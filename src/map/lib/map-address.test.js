import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getMapAddress,
	getVerseMapAddress,
	getWordsMapAddress,
	getWordMapAddress,
} from '../links.js';
import {
	DEFAULT_CONTEXT,
	DEFAULT_USES,
	USES,
	getViewSettings,
	readMapPage,
	readOpened,
	rememberView,
	writeMapPage,
} from './map-address.js';

const ids = ( search ) => readOpened( search ).opened.map( ( { id } ) => id );

test( 'what is open can be written to the address and read back', () => {
	const opened = [
		{ id: 'John.3.16', limit: 40 },
		{ id: 'G2889', limit: 40 },
		{ id: 'G622', limit: 120 },
		{ id: 'I John.4.9', limit: 40 },
		{ id: 'Song of Solomon.1.1', limit: 40 },
	];
	const search = writeMapPage( { opened } );
	assert.equal(
		search,
		'?open=John.3.16,G2889,G622.120,I+John.4.9,Song+of+Solomon.1.1'
	);
	assert.deepEqual( readOpened( search ), { opened, hasUnknown: false } );
} );

test( 'nothing being open is kept too', () => {
	assert.equal( writeMapPage( { opened: [] } ), '?open=' );
	assert.deepEqual( readOpened( '?open=' ), {
		opened: [],
		hasUnknown: false,
	} );
} );

test( 'an address with nothing in it starts at the first verse', () => {
	assert.deepEqual( ids( '' ), [ 'Genesis.1.1' ] );
} );

test( 'addresses from before there were several still work', () => {
	assert.deepEqual( ids( '?verse=John.3.16' ), [ 'John.3.16' ] );
	assert.deepEqual( readOpened( '?verse=John.3.99' ), {
		opened: [],
		hasUnknown: true,
	} );
} );

test( "leaves out repeats and what doesn't exist", () => {
	const { opened, hasUnknown } = readOpened(
		'?open=John.3.16,Nowhere.1.1,John.3.99,John.0.1,g2889,G2889,X12,John.3.16'
	);
	assert.deepEqual(
		opened.map( ( { id } ) => id ),
		[ 'John.3.16', 'G2889' ]
	);
	assert.equal( hasUnknown, true );
} );

test( "knows the verses that are only in the Hebrew and Greek text's chapters", () => {
	assert.deepEqual( ids( '?open=III+John.1.15,Revelation+of+John.12.18' ), [
		'III John.1.15',
		'Revelation of John.12.18',
	] );
} );

const john = [ { id: 'John.3.16', limit: 40 } ];

test( 'the view and its links are read from the address', () => {
	assert.deepEqual(
		readMapPage(
			'?open=John.3.16&view=arcs&shape=line&links=words&versions=ESV,KJV'
		),
		{
			opened: john,
			hasUnknown: false,
			view: 'arcs',
			links: [ 'words' ],
			shape: 'line',
			context: DEFAULT_CONTEXT,
			uses: DEFAULT_USES,
			versions: [ 'ESV', 'KJV' ],
		}
	);
	// Each view and its shapes.
	[
		[ 'nodes', '2d' ],
		[ 'nodes', '3d' ],
		[ 'arcs', 'circle' ],
		[ 'arcs', 'line' ],
		[ 'venn', 'circles' ],
		[ 'venn', 'rectangles' ],
	].forEach( ( [ view, shape ] ) => {
		const page = readMapPage( `?open=G26&view=${ view }&shape=${ shape }` );
		assert.equal( page.view, view );
		assert.equal( page.shape, shape );
	} );
	// Which kinds of links are drawn: both, one or none.
	[
		[ '', [ 'references', 'words' ] ],
		[ '&links=references', [ 'references' ] ],
		[ '&links=words', [ 'words' ] ],
		[ '&links=words,references', [ 'references', 'words' ] ],
		[ '&links=', [] ],
	].forEach( ( [ links, expected ] ) =>
		assert.deepEqual(
			readMapPage( `?open=G26&view=arcs${ links }` ).links,
			expected
		)
	);
} );

test( 'an address without them shows the nodes in 2D, and cross references in the arcs', () => {
	assert.deepEqual( readMapPage( '?open=John.3.16' ), {
		opened: john,
		hasUnknown: false,
		view: 'nodes',
		links: [ 'references', 'words' ],
		shape: '2d',
		context: DEFAULT_CONTEXT,
		uses: Infinity,
		versions: [],
	} );
} );

test( "views, links and versions that aren't known are left out", () => {
	const page = readMapPage(
		'?open=John.3.16&view=nope&links=sideways&versions=ESV,%2Fnope%26'
	);
	assert.equal( page.view, 'nodes' );
	assert.equal( page.shape, '2d' );
	assert.deepEqual( page.links, [ 'references', 'words' ] );
	// Shared words are now part of words, so the old name is left out.
	assert.deepEqual(
		readMapPage( '?open=G26&view=arcs&links=shared,references' ).links,
		[ 'references' ]
	);
	assert.deepEqual( page.versions, [ 'ESV' ] );
	// From before there were four views.
	assert.equal( readMapPage( '?open=G26&view=words' ).view, 'nodes' );
} );

test( 'the whole Bible, which was taken out, opens the arcs as usual', () => {
	assert.deepEqual(
		readMapPage( '?open=John.3.16&view=arcs&all=1' ),
		readMapPage( '?open=John.3.16&view=arcs' )
	);
} );

test( 'everything on the page is written to the address and read back', () => {
	const page = {
		opened: [
			{ id: 'John.3.16', limit: 40 },
			{ id: 'G26', limit: 80 },
		],
		hasUnknown: false,
		view: 'arcs',
		links: [ 'words' ],
		shape: 'line',
		context: 4,
		uses: 20,
		versions: [ 'KJV', 'ESV' ],
	};
	const search = writeMapPage( page );
	assert.equal(
		search,
		'?open=John.3.16,G26.80&view=arcs&shape=line&links=words&context=4&uses=20&versions=KJV,ESV'
	);
	assert.deepEqual( readMapPage( search ), page );
} );

test( 'what the page starts with is left out of the address', () => {
	assert.equal(
		writeMapPage( {
			opened: john,
			view: 'nodes',
			shape: '2d',
			links: [ 'references', 'words' ],
			context: DEFAULT_CONTEXT,
			uses: Infinity,
			versions: [],
		} ),
		'?open=John.3.16'
	);
	assert.equal(
		writeMapPage( {
			opened: john,
			view: 'arcs',
			shape: 'circle',
			links: [ 'words', 'references' ],
		} ),
		'?open=John.3.16&view=arcs'
	);
	// Neither is kept too.
	assert.equal(
		writeMapPage( { opened: john, view: 'arcs', links: [] } ),
		'?open=John.3.16&view=arcs&links='
	);
	assert.deepEqual(
		readMapPage( '?open=John.3.16&view=arcs&links=' ).links,
		[]
	);
} );

test( 'switching views keeps what is open, how many verses each word shows, and the links', () => {
	const page = readMapPage( '?open=G26.80,John.3.16&view=arcs&links=words' );
	const search = writeMapPage( { ...page, shape: 'line' } );
	assert.equal(
		search,
		'?open=G26.80,John.3.16&view=arcs&shape=line&links=words'
	);
	assert.deepEqual( readMapPage( search ).opened, page.opened );
	assert.deepEqual( readMapPage( search ).links, [ 'words' ] );
} );

test( 'an empty map stays empty, and no address at all starts at the first verse', () => {
	assert.deepEqual( readMapPage( '?open=&view=arcs' ).opened, [] );
	assert.deepEqual(
		readMapPage( '' ).opened.map( ( { id } ) => id ),
		[ 'Genesis.1.1' ]
	);
} );

test( 'the link from a bookmark opens its cross references in a circle', () => {
	const address = getMapAddress(
		[ { book: 'Song of Solomon', chapter: 1, verse: 2 } ],
		[ 'KJV', 'original' ]
	);
	assert.equal(
		address,
		'map/?open=Song+of+Solomon.1.2&view=arcs&versions=KJV,original'
	);
	assert.deepEqual( readMapPage( address.slice( address.indexOf( '?' ) ) ), {
		opened: [ { id: 'Song of Solomon.1.2', limit: 40 } ],
		hasUnknown: false,
		view: 'arcs',
		links: [ 'references', 'words' ],
		shape: 'circle',
		context: DEFAULT_CONTEXT,
		uses: DEFAULT_USES,
		versions: [ 'KJV', 'original' ],
	} );
} );

test( "the link from the bookmarks' Combined panel opens them all in the arcs", () => {
	const address = getMapAddress(
		[
			{ book: 'John', chapter: 3, verse: 16 },
			{ book: 'I John', chapter: 4, verse: 9 },
		],
		[ 'KJV' ]
	);
	assert.equal(
		address,
		'map/?open=John.3.16,I+John.4.9&view=arcs&versions=KJV'
	);
} );

test( "the link from a word opens where it's used in a circle", () => {
	const address = getWordMapAddress( 'G26' );
	assert.equal( address, 'map/?open=G26&view=arcs' );
	const page = readMapPage( address.slice( address.indexOf( '?' ) ) );
	assert.equal( page.view, 'arcs' );
	assert.equal( page.shape, 'circle' );
	assert.deepEqual( page.links, [ 'references', 'words' ] );
} );

test( 'the link from the words panel opens its words on the map', () => {
	const address = getWordsMapAddress( [ 'G26', 'H430' ] );
	assert.equal( address, 'map/?open=G26,H430' );
	const page = readMapPage( address.slice( address.indexOf( '?' ) ) );
	assert.equal( page.view, 'nodes' );
	assert.deepEqual(
		page.opened.map( ( { id } ) => id ),
		[ 'G26', 'H430' ]
	);
} );

test( 'the link from the Combined panel opens its words as a Venn diagram', () => {
	const address = getWordsMapAddress( [ 'G26', 'G2316' ], 'venn' );
	assert.equal( address, 'map/?open=G26,G2316&view=venn' );
	const page = readMapPage( address.slice( address.indexOf( '?' ) ) );
	assert.equal( page.view, 'venn' );
	assert.equal( page.shape, 'circles' );
} );

test( 'the link from a verse opens the 2D map', () => {
	assert.equal(
		getVerseMapAddress( { book: 'I John', chapter: 4, verse: 8 } ),
		'map/?open=I+John.4.8'
	);
} );

test( 'how much context and how rare words are, are kept in the address', () => {
	const page = readMapPage( '?open=John.3.16&view=arcs&context=5&uses=200' );
	assert.equal( page.context, 5 );
	assert.equal( page.uses, 200 );
	assert.equal(
		writeMapPage( page ),
		'?open=John.3.16&view=arcs&context=5&uses=200'
	);
	// The defaults are left out.
	assert.equal(
		writeMapPage( {
			...page,
			context: DEFAULT_CONTEXT,
			uses: DEFAULT_USES,
		} ),
		'?open=John.3.16&view=arcs'
	);
	const plain = readMapPage( '?open=John.3.16&view=arcs' );
	assert.equal( plain.context, DEFAULT_CONTEXT );
	assert.equal( plain.uses, DEFAULT_USES );
	// The verse alone.
	assert.equal( DEFAULT_CONTEXT, 0 );
	// How many verses a word can be in.
	assert.equal( DEFAULT_USES, 50 );
	USES.forEach( ( uses ) =>
		assert.equal(
			readMapPage( writeMapPage( { ...page, uses } ) ).uses,
			uses
		)
	);
	// The last is any number.
	assert.equal( USES.at( -1 ), Infinity );
	assert.equal(
		writeMapPage( { ...page, uses: Infinity } ),
		'?open=John.3.16&view=arcs&context=5&uses=all'
	);
	// From the same verse to ten either side.
	assert.equal( readMapPage( '?open=G26&context=0' ).context, 0 );
	assert.equal( readMapPage( '?open=G26&context=10' ).context, 10 );
} );

test( "context and uses the controls can't give fall back to the defaults", () => {
	[ 'nope', '-1', '11', '2.5', '' ].forEach( ( context ) =>
		assert.equal(
			readMapPage( `?open=G26&context=${ context }` ).context,
			DEFAULT_CONTEXT
		)
	);
	[ 'nope', '0', '-5', '', '51', '2.5' ].forEach( ( uses ) =>
		assert.equal(
			readMapPage( `?open=G26&view=arcs&uses=${ uses }` ).uses,
			DEFAULT_USES
		)
	);
} );

test( 'the passages view, which was taken out, opens the nodes in 2D', () => {
	const page = readMapPage( '?open=John.3.16&view=passages' );
	assert.equal( page.view, 'nodes' );
	assert.equal( page.shape, '2d' );
} );

test( 'addresses from before the views had shapes open the same view', () => {
	[
		[ '2d', 'nodes', '2d' ],
		[ '3d', 'nodes', '3d' ],
		[ 'circle', 'arcs', 'circle' ],
		[ 'line', 'arcs', 'line' ],
		[ 'venn', 'venn', 'circles' ],
	].forEach( ( [ old, view, shape ] ) => {
		const page = readMapPage( `?open=G26&view=${ old }` );
		assert.equal( page.view, view );
		assert.equal( page.shape, shape );
	} );
	// And are written the new way.
	assert.equal(
		writeMapPage( readMapPage( '?open=G26&view=line' ) ),
		'?open=G26&view=arcs&shape=line'
	);
} );

test( "a shape that isn't one of its view's is that view's first", () => {
	assert.equal(
		readMapPage( '?open=G26&view=arcs&shape=3d' ).shape,
		'circle'
	);
	assert.equal( readMapPage( '?open=G26&shape=line' ).shape, '2d' );
	// So switching views starts on the new view's first shape.
	assert.equal(
		writeMapPage( { opened: john, view: 'arcs', shape: '3d' } ),
		'?open=John.3.16&view=arcs'
	);
} );

test( "the Venn view's shape is kept in the address, circles by default", () => {
	const page = readMapPage( '?open=G2889,G622&view=venn&shape=rectangles' );
	assert.equal( page.shape, 'rectangles' );
	assert.equal(
		writeMapPage( page ),
		'?open=G2889,G622&view=venn&shape=rectangles'
	);
	// Circles are left out.
	assert.equal(
		writeMapPage( { ...page, shape: 'circles' } ),
		'?open=G2889,G622&view=venn'
	);
	assert.equal( readMapPage( '?open=G2889&view=venn' ).shape, 'circles' );
	[ 'nope', '', 'squares' ].forEach( ( shape ) =>
		assert.equal(
			readMapPage( `?open=G2889&view=venn&shape=${ shape }` ).shape,
			'circles'
		)
	);
} );

test( 'the grid is a view with no shapes', () => {
	const page = readMapPage( '?open=G26&view=grid&shape=line' );
	assert.equal( page.view, 'grid' );
	assert.equal( page.shape, null );
	assert.equal( writeMapPage( page ), '?open=G26&view=grid' );
	// To another view, on its first shape.
	assert.equal(
		readMapPage( writeMapPage( { ...page, view: 'arcs' } ) ).shape,
		'circle'
	);
} );

test( 'each view goes back to the settings it was left with', () => {
	const arcs = readMapPage(
		'?open=G26&view=arcs&shape=line&links=words&context=4&uses=100'
	);
	const nodes = readMapPage( '?open=John.3.16&shape=3d&context=3' );
	const remembered = rememberView( rememberView( {}, arcs ), nodes );
	// What's open is the same in every view, so it's not one of them.
	assert.equal(
		writeMapPage( { ...nodes, ...getViewSettings( remembered, 'arcs' ) } ),
		'?open=John.3.16&view=arcs&shape=line&links=words&context=4&uses=100'
	);
	assert.equal(
		writeMapPage( { ...arcs, ...getViewSettings( remembered, 'nodes' ) } ),
		'?open=G26&shape=3d&context=3'
	);
} );

test( "a view that hasn't been shown starts with its own defaults", () => {
	const nodes = readMapPage( '?open=G26&shape=3d&context=7' );
	const remembered = rememberView( {}, nodes );
	assert.equal(
		writeMapPage( { ...nodes, ...getViewSettings( remembered, 'venn' ) } ),
		'?open=G26&view=venn'
	);
} );

test( 'a view is remembered as it was last', () => {
	const remembered = [ 'context=4', 'context=9' ].reduce(
		( all, setting ) =>
			rememberView( all, readMapPage( `?open=G26&${ setting }` ) ),
		{}
	);
	assert.equal( getViewSettings( remembered, 'nodes' ).context, 9 );
} );

test( 'the nodes start with any number of uses, and the arcs with only rare words', () => {
	const nodes = readMapPage( '?open=John.3.16' );
	assert.equal( nodes.uses, Infinity );
	assert.equal( writeMapPage( nodes ), '?open=John.3.16' );
	assert.equal(
		writeMapPage( { ...nodes, uses: DEFAULT_USES } ),
		'?open=John.3.16&uses=50'
	);
	assert.equal( readMapPage( '?open=John.3.16&uses=50' ).uses, 50 );
	// A view that hasn't been shown starts with its own.
	assert.equal( getViewSettings( {}, 'arcs' ).uses, DEFAULT_USES );
	assert.equal( getViewSettings( {}, 'nodes' ).uses, Infinity );
} );

test( 'any number of uses is remembered when the page is reloaded', () => {
	const arcs = readMapPage( '?open=John.3.16&view=arcs&uses=all' );
	// As it's kept in the tab.
	const remembered = JSON.parse( JSON.stringify( rememberView( {}, arcs ) ) );
	assert.equal(
		writeMapPage( { ...arcs, ...getViewSettings( remembered, 'arcs' ) } ),
		'?open=John.3.16&view=arcs&uses=all'
	);
} );
