import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	centreOn,
	mixNumbers,
	openingView,
	planMove,
} from './word-tree-motion.js';

test( 'centreOn centres a word without changing the zoom', () => {
	assert.deepEqual(
		centreOn( { x: 330, y: -150 }, [ 1000, -700, 800, 600 ] ),
		[ -70, -450, 800, 600 ]
	);
} );

test( 'mixNumbers goes from one list of numbers to another', () => {
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 0 ), [ 0, 10 ] );
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 0.5 ), [ 50, 20 ] );
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 1 ), [ 100, 30 ] );
} );

const SIZE = { width: 800, height: 600 };
const WORD = { x: 330, y: -150 };

test( 'openingView fits in a family that can be read that way', () => {
	const bounds = [ -300, -400, 600, 500 ];
	assert.deepEqual( openingView( bounds, WORD, SIZE, 1.5 ), bounds );
	// As big as can be read.
	const largest = [ -600, -800, 1200, 900 ];
	assert.deepEqual( openingView( largest, WORD, SIZE, 1.5 ), largest );
} );

test( 'openingView centres on the word in a family too wide to read', () => {
	assert.deepEqual(
		openingView( [ -9000, -800, 20000, 900 ], WORD, SIZE, 1.5 ),
		[ -270, -600, 1200, 900 ]
	);
} );

test( 'openingView centres on the word in a family too tall to read', () => {
	assert.deepEqual(
		openingView( [ -300, -4000, 600, 4100 ], WORD, SIZE, 1.5 ),
		[ -270, -600, 1200, 900 ]
	);
} );

test( 'planMove moves words from where they were', () => {
	const shown = new Map( [ [ 'G1', { x: 5, y: 10 } ] ] );
	const from = planMove( [ { id: 'G1', parent: null, x: 0, y: 0 } ], shown );
	assert.deepEqual( from.get( 'G1' ), { x: 5, y: 10 } );
} );

test( 'planMove grows new words out of the word they hang from', () => {
	const nodes = [
		{ id: 'G1', parent: null, x: 0, y: 0 },
		{ id: 'G2', parent: 'G1', x: 20, y: -100 },
		{ id: 'G3', parent: 'G2', x: 40, y: -200 },
	];
	const from = planMove( nodes, new Map( [ [ 'G1', { x: 5, y: 10 } ] ] ) );
	assert.deepEqual( from.get( 'G2' ), { x: 5, y: 10 } );
	// G3 hangs from G2, which is new too.
	assert.deepEqual( from.get( 'G3' ), { x: 5, y: 10 } );
} );

test( 'planMove grows a new tree out of the ground where it stands', () => {
	const nodes = [
		{ id: 'H1', parent: null, x: 300, y: 0 },
		{ id: 'H2', parent: 'H1', x: 320, y: -100 },
	];
	const from = planMove( nodes, new Map() );
	assert.deepEqual( from.get( 'H1' ), { x: 300, y: 0 } );
	assert.deepEqual( from.get( 'H2' ), { x: 300, y: 0 } );
} );
