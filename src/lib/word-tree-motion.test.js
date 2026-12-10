import { test } from 'node:test';
import assert from 'node:assert/strict';

import { centreOn, mixNumbers, openingView } from './word-tree-motion.js';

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
