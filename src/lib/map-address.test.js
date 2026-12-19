import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getMapAddress } from './cross-reference-map-address.js';
import {
	MOST_STOPS,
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

test( 'the view, layout and whole Bible are read from the address', () => {
	assert.deepEqual(
		readMapPage(
			'?open=John.3.16&view=references&layout=line&all=1&versions=ESV,KJV'
		),
		{
			opened: john,
			hasUnknown: false,
			view: 'references',
			layout: 'line',
			isAll: true,
			most: 250,
			versions: [ 'ESV', 'KJV' ],
		}
	);
	assert.equal( readMapPage( '?open=G26&view=words' ).view, 'words' );
	assert.equal( readMapPage( '?open=John.3.16&layout=3d' ).layout, '3d' );
} );

test( 'an address without them shows the map of verses and words', () => {
	assert.deepEqual( readMapPage( '?open=John.3.16' ), {
		opened: john,
		hasUnknown: false,
		view: 'map',
		layout: null,
		isAll: false,
		most: 250,
		versions: [],
	} );
} );

test( "views, layouts and versions that aren't known are left out", () => {
	const page = readMapPage(
		'?open=John.3.16&view=nope&layout=sideways&all=yes&versions=ESV,%2Fnope%26'
	);
	assert.equal( page.view, 'map' );
	assert.equal( page.layout, null );
	assert.equal( page.isAll, false );
	assert.deepEqual( page.versions, [ 'ESV' ] );
} );

test( 'everything on the page is written to the address and read back', () => {
	const page = {
		opened: [
			{ id: 'John.3.16', limit: 40 },
			{ id: 'G26', limit: 80 },
		],
		hasUnknown: false,
		view: 'references',
		layout: 'line',
		isAll: true,
		most: 250,
		versions: [ 'KJV', 'ESV' ],
	};
	const search = writeMapPage( page );
	assert.equal(
		search,
		'?open=John.3.16,G26.80&view=references&layout=line&all=1&versions=KJV,ESV'
	);
	assert.deepEqual( readMapPage( search ), page );
} );

test( 'what the page starts with is left out of the address', () => {
	assert.equal(
		writeMapPage( {
			opened: john,
			view: 'map',
			layout: null,
			isAll: false,
			most: 250,
			versions: [],
		} ),
		'?open=John.3.16'
	);
} );

test( 'switching views keeps what is open, and how many verses each word shows', () => {
	const page = readMapPage( '?open=G26.80,John.3.16&layout=3d' );
	const search = writeMapPage( { ...page, view: 'words' } );
	assert.equal( search, '?open=G26.80,John.3.16&view=words&layout=3d' );
	assert.deepEqual( readMapPage( search ).opened, page.opened );
} );

test( 'an empty map stays empty, and no address at all starts at the first verse', () => {
	assert.deepEqual( readMapPage( '?open=&view=words' ).opened, [] );
	assert.deepEqual(
		readMapPage( '' ).opened.map( ( { id } ) => id ),
		[ 'Genesis.1.1' ]
	);
} );

test( 'the link from a verse in the app opens its cross references', () => {
	const address = getMapAddress(
		{ book: 'Song of Solomon', chapter: 1, verse: 2 },
		[ 'KJV', 'original' ]
	);
	assert.equal(
		address,
		'map/?open=Song+of+Solomon.1.2&view=references&versions=KJV,original'
	);
	assert.deepEqual( readMapPage( address.slice( address.indexOf( '?' ) ) ), {
		opened: [ { id: 'Song of Solomon.1.2', limit: 40 } ],
		hasUnknown: false,
		view: 'references',
		layout: null,
		isAll: false,
		most: 250,
		versions: [ 'KJV', 'original' ],
	} );
} );

test( 'the verse view and how common its words can be are kept in the address', () => {
	const page = readMapPage( '?open=John.3.16&view=verse&most=1000' );
	assert.equal( page.view, 'verse' );
	assert.equal( page.most, 1000 );
	assert.equal(
		writeMapPage( page ),
		'?open=John.3.16&view=verse&most=1000'
	);
	// The default is left out.
	assert.equal(
		writeMapPage( { ...page, most: 250 } ),
		'?open=John.3.16&view=verse'
	);
} );

test( "a cutoff that isn't one of the slider's falls back to the default", () => {
	[ 'nope', '300', '-10', '0', '' ].forEach( ( most ) =>
		assert.equal(
			readMapPage( `?open=John.3.16&view=verse&most=${ most }` ).most,
			250
		)
	);
	assert.deepEqual(
		MOST_STOPS,
		[ 10, 25, 50, 100, 250, 500, 1000, 2500, 7000 ]
	);
} );
