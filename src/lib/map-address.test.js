import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readIs3d, readOpened, writeOpened } from './map-address.js';

const ids = ( search ) => readOpened( search ).opened.map( ( { id } ) => id );

test( 'what is open can be written to the address and read back', () => {
	const opened = [
		{ id: 'John.3.16', limit: 40 },
		{ id: 'G2889', limit: 40 },
		{ id: 'G622', limit: 120 },
		{ id: 'I John.4.9', limit: 40 },
		{ id: 'Song of Solomon.1.1', limit: 40 },
	];
	const search = writeOpened( opened );
	assert.equal(
		search,
		'?open=John.3.16,G2889,G622.120,I+John.4.9,Song+of+Solomon.1.1'
	);
	assert.deepEqual( readOpened( search ), { opened, hasUnknown: false } );
} );

test( 'nothing being open is kept too', () => {
	assert.equal( writeOpened( [] ), '?open=' );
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

test( 'the address says whether the map is in 3D', () => {
	const opened = [ { id: 'John.3.16', limit: 40 } ];
	assert.equal(
		writeOpened( opened, { is3d: true } ),
		'?open=John.3.16&view=3d'
	);
	assert.equal( writeOpened( opened ), '?open=John.3.16' );
	assert.equal( readIs3d( '?open=John.3.16&view=3d' ), true );
	assert.equal( readIs3d( '?open=John.3.16' ), false );
	assert.deepEqual( ids( '?open=John.3.16&view=3d' ), [ 'John.3.16' ] );
} );
