import { test } from 'node:test';
import assert from 'node:assert/strict';

import { addArc, addCurve, getShades } from './arc-density.js';

const WIDTH = 101;
const HEIGHT = 60;
const COLOR = [ 10, 20, 30 ];

const createPicture = () => new Float32Array( WIDTH * HEIGHT * 4 );

// How many arcs cross each point, which is after its red, green and blue.
const getCounts = ( picture ) =>
	picture.filter( ( _, index ) => index % 4 === 3 );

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
	const picture = createPicture();
	addArc( picture, WIDTH, HEIGHT, 10, 90, 50, COLOR );
	const counts = getCounts( picture );
	assert.equal( getTop( counts, 50 ), 50 );
	assert.equal( getTop( counts, 9 ), -1 );
	assert.equal( getTop( counts, 91 ), -1 );
	assert.ok( counts[ ( HEIGHT - 1 ) * WIDTH + 10 ] > 0 );
	assert.ok( counts[ ( HEIGHT - 1 ) * WIDTH + 90 ] > 0 );
} );

test( 'an arc has no gaps', () => {
	const picture = createPicture();
	addArc( picture, WIDTH, HEIGHT, 10, 90, 50, COLOR );
	const counts = getCounts( picture );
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
	const picture = createPicture();
	addArc( picture, WIDTH, HEIGHT, 10, 90, 50, COLOR );
	const once = picture.slice();
	addArc( picture, WIDTH, HEIGHT, 10, 90, 50, COLOR );
	assert.deepEqual(
		picture,
		once.map( ( count ) => count * 2 )
	);
} );

test( 'an arc that starts and ends at one point, or is too tall, stays inside', () => {
	const picture = createPicture();
	addArc( picture, WIDTH, HEIGHT, 40, 40, 0, COLOR );
	assert.ok( getCounts( picture )[ ( HEIGHT - 1 ) * WIDTH + 40 ] > 0 );
	addArc( picture, WIDTH, HEIGHT, 0, WIDTH - 1, HEIGHT * 2, COLOR );
	assert.ok( picture.every( Number.isFinite ) );
} );

test( 'a curve goes from its start to its end, bending to its control', () => {
	const picture = createPicture();
	addCurve(
		picture,
		WIDTH,
		HEIGHT,
		{ x: 10, y: 50 },
		{ x: 50, y: 10 },
		{ x: 90, y: 50 },
		COLOR
	);
	const counts = getCounts( picture );
	const at = ( x, y ) => counts[ y * WIDTH + x ];
	assert.equal( at( 10, 50 ), 1 );
	assert.equal( at( 50, 30 ), 1 );
	assert.equal( at( 90, 50 ), 1 );
	for ( let x = 10; x <= 90; x++ ) {
		let inColumn = 0;
		for ( let y = 0; y < HEIGHT; y++ ) {
			inColumn += at( x, y );
		}
		assert.ok( inColumn > 0, `column ${ x }` );
	}
	assert.ok( counts.every( ( count ) => count <= 1 ) );
} );

test( 'a curve that leaves the picture is cut off', () => {
	const picture = createPicture();
	addCurve(
		picture,
		WIDTH,
		HEIGHT,
		{ x: -20, y: 5 },
		{ x: 50, y: 5 },
		{ x: 120, y: 5 },
		COLOR
	);
	assert.equal(
		getCounts( picture ).reduce( ( sum, count ) => sum + count, 0 ),
		WIDTH
	);
} );

test( 'where more arcs cross is stronger, and where none do is clear', () => {
	const pixels = getShades(
		new Float32Array(
			[ 0, 1, 10, 100, 0 ].flatMap( ( count ) => [
				...COLOR.map( ( part ) => part * count ),
				count,
			] )
		)
	);
	const alphas = [ 0, 1, 2, 3 ].map( ( index ) => pixels[ index * 4 + 3 ] );
	assert.equal( alphas[ 0 ], 0 );
	assert.ok( alphas[ 1 ] > 0 );
	assert.ok( alphas[ 2 ] > alphas[ 1 ] );
	assert.ok( alphas[ 3 ] > alphas[ 2 ] );
	assert.deepEqual( [ ...pixels.slice( 4, 7 ) ], COLOR );
} );

test( 'where colours cross, they are mixed by how many each has', () => {
	const picture = createPicture();
	const add = ( color ) =>
		addArc( picture, WIDTH, HEIGHT, 10, 90, 50, color );
	add( [ 100, 0, 0 ] );
	add( [ 100, 0, 0 ] );
	add( [ 100, 0, 0 ] );
	add( [ 0, 100, 0 ] );
	const top = ( ( HEIGHT - 51 ) * WIDTH + 50 ) * 4;
	assert.deepEqual(
		[ ...getShades( picture ).slice( top, top + 3 ) ],
		[ 75, 25, 0 ]
	);
} );
