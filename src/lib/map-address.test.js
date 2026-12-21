import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getMapAddress,
	getVerseMapAddress,
	getWordMapAddress,
} from './cross-reference-map-address.js';
import {
	DEFAULT_CONTEXT,
	DEFAULT_STRENGTH,
	readMapPage,
	readOpened,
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

test( 'the view, its links and the whole Bible are read from the address', () => {
	assert.deepEqual(
		readMapPage(
			'?open=John.3.16&view=line&links=words&all=1&versions=ESV,KJV'
		),
		{
			opened: john,
			hasUnknown: false,
			view: 'line',
			links: [ 'words' ],
			isAll: true,
			context: DEFAULT_CONTEXT,
			strength: DEFAULT_STRENGTH,
			versions: [ 'ESV', 'KJV' ],
		}
	);
	[ '2d', '3d', 'circle', 'line', 'venn' ].forEach( ( view ) =>
		assert.equal( readMapPage( `?open=G26&view=${ view }` ).view, view )
	);
	// Which kinds of links are drawn: both, one or none.
	[
		[ '', [ 'references', 'words' ] ],
		[ '&links=references', [ 'references' ] ],
		[ '&links=words', [ 'words' ] ],
		[ '&links=words,references', [ 'references', 'words' ] ],
		[ '&links=', [] ],
	].forEach( ( [ links, expected ] ) =>
		assert.deepEqual(
			readMapPage( `?open=G26&view=circle${ links }` ).links,
			expected
		)
	);
} );

test( 'an address without them shows the 2D map, and cross references in a circle or line', () => {
	assert.deepEqual( readMapPage( '?open=John.3.16' ), {
		opened: john,
		hasUnknown: false,
		view: '2d',
		links: [ 'references', 'words' ],
		isAll: false,
		context: DEFAULT_CONTEXT,
		strength: DEFAULT_STRENGTH,
		versions: [],
	} );
} );

test( "views, links and versions that aren't known are left out", () => {
	const page = readMapPage(
		'?open=John.3.16&view=nope&links=sideways&all=yes&versions=ESV,%2Fnope%26'
	);
	assert.equal( page.view, '2d' );
	assert.deepEqual( page.links, [ 'references', 'words' ] );
	// Shared words are now part of words, so the old name is left out.
	assert.deepEqual(
		readMapPage( '?open=G26&view=circle&links=shared,references' ).links,
		[ 'references' ]
	);
	assert.equal( page.isAll, false );
	assert.deepEqual( page.versions, [ 'ESV' ] );
	// From before there were four views.
	assert.equal( readMapPage( '?open=G26&view=words' ).view, '2d' );
} );

test( 'everything on the page is written to the address and read back', () => {
	const page = {
		opened: [
			{ id: 'John.3.16', limit: 40 },
			{ id: 'G26', limit: 80 },
		],
		hasUnknown: false,
		view: 'line',
		links: [ 'words' ],
		isAll: true,
		context: 4,
		strength: 25,
		versions: [ 'KJV', 'ESV' ],
	};
	const search = writeMapPage( page );
	assert.equal(
		search,
		'?open=John.3.16,G26.80&view=line&links=words&all=1&context=4&strength=25&versions=KJV,ESV'
	);
	assert.deepEqual( readMapPage( search ), page );
} );

test( 'what the page starts with is left out of the address', () => {
	assert.equal(
		writeMapPage( {
			opened: john,
			view: '2d',
			links: [ 'references', 'words' ],
			isAll: false,
			context: DEFAULT_CONTEXT,
			strength: DEFAULT_STRENGTH,
			versions: [],
		} ),
		'?open=John.3.16'
	);
	assert.equal(
		writeMapPage( {
			opened: john,
			view: 'circle',
			links: [ 'words', 'references' ],
		} ),
		'?open=John.3.16&view=circle'
	);
	// Neither is kept too.
	assert.equal(
		writeMapPage( { opened: john, view: 'circle', links: [] } ),
		'?open=John.3.16&view=circle&links='
	);
	assert.deepEqual(
		readMapPage( '?open=John.3.16&view=circle&links=' ).links,
		[]
	);
} );

test( 'switching views keeps what is open, how many verses each word shows, and the links', () => {
	const page = readMapPage(
		'?open=G26.80,John.3.16&view=circle&links=words'
	);
	const search = writeMapPage( { ...page, view: 'line' } );
	assert.equal( search, '?open=G26.80,John.3.16&view=line&links=words' );
	assert.deepEqual( readMapPage( search ).opened, page.opened );
	assert.deepEqual( readMapPage( search ).links, [ 'words' ] );
} );

test( 'an empty map stays empty, and no address at all starts at the first verse', () => {
	assert.deepEqual( readMapPage( '?open=&view=circle' ).opened, [] );
	assert.deepEqual(
		readMapPage( '' ).opened.map( ( { id } ) => id ),
		[ 'Genesis.1.1' ]
	);
} );

test( 'the link from a bookmark opens its cross references in a circle', () => {
	const address = getMapAddress(
		{ book: 'Song of Solomon', chapter: 1, verse: 2 },
		[ 'KJV', 'original' ]
	);
	assert.equal(
		address,
		'map/?open=Song+of+Solomon.1.2&view=circle&versions=KJV,original'
	);
	assert.deepEqual( readMapPage( address.slice( address.indexOf( '?' ) ) ), {
		opened: [ { id: 'Song of Solomon.1.2', limit: 40 } ],
		hasUnknown: false,
		view: 'circle',
		links: [ 'references', 'words' ],
		isAll: false,
		context: DEFAULT_CONTEXT,
		strength: DEFAULT_STRENGTH,
		versions: [ 'KJV', 'original' ],
	} );
} );

test( "the link from a word opens where it's used in a circle", () => {
	const address = getWordMapAddress( 'G26' );
	assert.equal( address, 'map/?open=G26&view=circle' );
	const page = readMapPage( address.slice( address.indexOf( '?' ) ) );
	assert.equal( page.view, 'circle' );
	assert.deepEqual( page.links, [ 'references', 'words' ] );
} );

test( 'the link from a verse opens the 2D map', () => {
	assert.equal(
		getVerseMapAddress( { book: 'I John', chapter: 4, verse: 8 } ),
		'map/?open=I+John.4.8'
	);
} );

test( 'how much context and the strength cutoff are kept in the address', () => {
	const page = readMapPage(
		'?open=John.3.16&view=circle&context=5&strength=30'
	);
	assert.equal( page.context, 5 );
	assert.equal( page.strength, 30 );
	assert.equal(
		writeMapPage( page ),
		'?open=John.3.16&view=circle&context=5&strength=30'
	);
	// The defaults are left out.
	assert.equal(
		writeMapPage( {
			...page,
			context: DEFAULT_CONTEXT,
			strength: DEFAULT_STRENGTH,
		} ),
		'?open=John.3.16&view=circle'
	);
	const plain = readMapPage( '?open=John.3.16&view=circle' );
	assert.equal( plain.context, DEFAULT_CONTEXT );
	assert.equal( plain.strength, DEFAULT_STRENGTH );
	assert.equal( DEFAULT_CONTEXT, 2 );
	// A share of the strongest link, as a percentage.
	assert.equal( DEFAULT_STRENGTH, 60 );
	assert.equal( readMapPage( '?open=G26&strength=100' ).strength, 100 );
	assert.equal( readMapPage( '?open=G26&strength=1' ).strength, 1 );
	// From the same verse to ten either side.
	assert.equal( readMapPage( '?open=G26&context=0' ).context, 0 );
	assert.equal( readMapPage( '?open=G26&context=10' ).context, 10 );
} );

test( "context and strength the controls can't give fall back to the defaults", () => {
	[ 'nope', '-1', '11', '2.5', '' ].forEach( ( context ) =>
		assert.equal(
			readMapPage( `?open=G26&context=${ context }` ).context,
			DEFAULT_CONTEXT
		)
	);
	[ 'nope', '0', '-5', '', '101', '2.5' ].forEach( ( strength ) =>
		assert.equal(
			readMapPage( `?open=G26&strength=${ strength }` ).strength,
			DEFAULT_STRENGTH
		)
	);
} );

test( 'the passages view, which was taken out, opens the 2D map', () => {
	assert.equal( readMapPage( '?open=John.3.16&view=passages' ).view, '2d' );
} );
