import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getAngle, getCurve, getPoint } from './circle.js';
import { VERSE_COUNT } from './cross-reference-map.js';

const CIRCLE = { x: 200, y: 200, radius: 100 };

const isNear = ( actual, expected, message ) =>
	assert.ok(
		Math.abs( actual - expected ) < 0.01,
		`${ message }: ${ actual } is not ${ expected }`
	);

const fromCentre = ( { x, y } ) => Math.hypot( x - CIRCLE.x, y - CIRCLE.y );

test( 'the Bible goes clockwise from the top, with a gap at the end', () => {
	const start = getPoint( CIRCLE, getAngle( 0 ) );
	const quarter = getPoint( CIRCLE, getAngle( VERSE_COUNT / 4 ) );
	const half = getPoint( CIRCLE, getAngle( VERSE_COUNT / 2 ) );
	const end = getPoint( CIRCLE, getAngle( VERSE_COUNT ) );
	assert.ok( start.y < 110 && start.x > 200 );
	assert.ok( quarter.x > 290 );
	isNear( half.x, 200, 'half x' );
	isNear( half.y, 300, 'half y' );
	assert.ok( end.y < 110 && end.x < 200 );
	assert.ok( start.x - end.x > 2 );
} );

test( 'a point can be outside the circle', () => {
	isNear( fromCentre( getPoint( CIRCLE, 1, 30 ) ), 130, 'distance' );
} );

test( 'a curve starts and ends on the circle, at its verses', () => {
	const { start, end } = getCurve( CIRCLE, 100, 9000, 10 );
	assert.deepEqual( start, getPoint( CIRCLE, getAngle( 100.5 ) ) );
	assert.deepEqual( end, getPoint( CIRCLE, getAngle( 9000.5 ) ) );
} );

test( 'the further apart two verses are, the nearer the centre it goes', () => {
	const distances = [ 500, 4000, 9000, 15000 ].map( ( to ) =>
		fromCentre( getCurve( CIRCLE, 0, to, 0 ).middle )
	);
	assert.deepEqual(
		distances,
		[ ...distances ].sort( ( a, b ) => b - a )
	);
	assert.ok( distances[ 0 ] < 100 );
	assert.ok( distances[ 3 ] < 10 );
} );

test( 'verses next to each other still have a curve that stands out', () => {
	isNear(
		fromCentre( getCurve( CIRCLE, 500, 501, 14 ).middle ),
		86,
		'distance'
	);
} );

test( 'a curve is the same whichever way it goes', () => {
	const there = getCurve( CIRCLE, 200, 30000, 10 );
	const back = getCurve( CIRCLE, 30000, 200, 10 );
	isNear( there.control.x, back.control.x, 'control x' );
	isNear( there.control.y, back.control.y, 'control y' );
	// It's a short way over the gap, rather than through the centre.
	assert.ok( fromCentre( there.middle ) > 70 );
} );
