import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addArc, getShades } from './arc-density.js';

const WIDTH = 101;
const HEIGHT = 60;

// The height above the bottom row of the highest point in a column.
const getTop = ( counts, column ) => {
	for ( let row = 0; row < HEIGHT; row++ ) {
		if ( counts[ row * WIDTH + column ] ) {
			return HEIGHT - 1 - row;
		}
	}
	return -1;
};

test( 'an arc goes from its start, up to its rise, and down to its end', () => {
	const counts = new Float32Array( WIDTH * HEIGHT );
	addArc( counts, WIDTH, HEIGHT, 10, 90, 50 );
	assert.equal( getTop( counts, 50 ), 50 );
	assert.equal( getTop( counts, 9 ), -1 );
	assert.equal( getTop( counts, 91 ), -1 );
	assert.ok( counts[ ( HEIGHT - 1 ) * WIDTH + 10 ] > 0 );
	assert.ok( counts[ ( HEIGHT - 1 ) * WIDTH + 90 ] > 0 );
} );

test( 'an arc has no gaps', () => {
	const counts = new Float32Array( WIDTH * HEIGHT );
	addArc( counts, WIDTH, HEIGHT, 10, 90, 50 );
	for ( let column = 10; column <= 90; column++ ) {
		assert.ok( getTop( counts, column ) >= 0, `column ${ column }` );
	}
	for ( let row = HEIGHT - 51; row < HEIGHT; row++ ) {
		assert.ok(
			counts
				.subarray( row * WIDTH, ( row + 1 ) * WIDTH )
				.some( ( count ) => count > 0 ),
			`row ${ row }`
		);
	}
} );

test( 'arcs in the same place add up', () => {
	const counts = new Float32Array( WIDTH * HEIGHT );
	addArc( counts, WIDTH, HEIGHT, 10, 90, 50 );
	const once = counts.slice();
	addArc( counts, WIDTH, HEIGHT, 10, 90, 50 );
	assert.deepEqual(
		counts,
		once.map( ( count ) => count * 2 )
	);
} );

test( 'an arc that starts and ends at one point, or is too tall, stays inside', () => {
	const counts = new Float32Array( WIDTH * HEIGHT );
	addArc( counts, WIDTH, HEIGHT, 40, 40, 0 );
	assert.ok( counts[ ( HEIGHT - 1 ) * WIDTH + 40 ] > 0 );
	addArc( counts, WIDTH, HEIGHT, 0, WIDTH - 1, HEIGHT * 2 );
	assert.ok( counts.every( Number.isFinite ) );
} );

test( 'where more arcs cross is stronger, and where none do is clear', () => {
	const pixels = getShades(
		[ new Float32Array( [ 0, 1, 10, 100, 0 ] ) ],
		[ [ 10, 20, 30 ] ]
	);
	const alphas = [ 0, 1, 2, 3 ].map( ( index ) => pixels[ index * 4 + 3 ] );
	assert.equal( alphas[ 0 ], 0 );
	assert.ok( alphas[ 1 ] > 0 );
	assert.ok( alphas[ 2 ] > alphas[ 1 ] );
	assert.ok( alphas[ 3 ] > alphas[ 2 ] );
	assert.deepEqual( [ ...pixels.slice( 4, 7 ) ], [ 10, 20, 30 ] );
} );

test( 'where groups cross, the colour is mixed by how many each has', () => {
	const pixels = getShades(
		[ new Float32Array( [ 3 ] ), new Float32Array( [ 1 ] ) ],
		[
			[ 100, 0, 0 ],
			[ 0, 100, 0 ],
		]
	);
	assert.deepEqual( [ ...pixels.slice( 0, 3 ) ], [ 75, 25, 0 ] );
} );
