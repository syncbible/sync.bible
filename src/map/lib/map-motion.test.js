import { test } from 'node:test';
import assert from 'node:assert/strict';

import { carryOver } from './map-motion.js';

// Where a place in a drawing is on screen.
const onScreen = ( { x, y, scale }, view ) => ( {
	x: x * view.scale + view.x,
	y: y * view.scale + view.y,
	size: scale * view.scale,
} );

test( 'carryOver leaves a place alone when the view is the same', () => {
	const view = { x: 400, y: 300, scale: 0.8 };
	assert.deepEqual( carryOver( { x: 50, y: -20, scale: 1 }, view, view ), {
		x: 50,
		y: -20,
		scale: 1,
	} );
} );

test( 'carryOver keeps a place where it was on screen when the view scrolls', () => {
	assert.deepEqual(
		carryOver(
			{ x: 10, y: 10, scale: 1 },
			{ x: 100, y: 100, scale: 1 },
			{ x: 60, y: 130, scale: 1 }
		),
		{ x: 50, y: -20, scale: 1 }
	);
} );

test( 'carryOver keeps its place and size on screen when the view is zoomed', () => {
	const from = { x: 400, y: 300, scale: 1 };
	const to = { x: 250, y: 420, scale: 0.5 };
	const place = { x: 50, y: -20, scale: 1 };
	const carried = carryOver( place, from, to );
	assert.deepEqual( onScreen( carried, to ), onScreen( place, from ) );
	assert.equal( carried.scale, 2 );
} );
