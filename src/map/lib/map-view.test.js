import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getView,
	getViewBox,
	getWheelZoom,
	moveView,
	zoomView,
} from './map-view.js';

const size = { width: 1000, height: 500 };
const small = { left: -200, top: -100, width: 400, height: 250 };
const large = { left: 0, top: 0, width: 10000, height: 5000 };

// Where something on screen is in the map, from the middle of the screen.
const getPlace = ( view, { x, y } ) => ( {
	x: view.x + x / view.scale,
	y: view.y + y / view.scale,
} );

test( 'getView fits the whole map in the middle', () => {
	assert.deepEqual( getView( { bounds: small, size } ), {
		x: 0,
		y: 25,
		scale: 2,
		isMoved: false,
	} );
} );

test( "getView keeps a large map readable, showing what's asked for", () => {
	const view = getView( {
		bounds: large,
		size,
		target: { x: 4000, y: 3000 },
	} );
	assert.deepEqual( view, { x: 4000, y: 3000, scale: 0.65, isMoved: false } );
} );

test( "getView doesn't show what's beyond a large map's edge", () => {
	const view = getView( { bounds: large, size, target: { x: 0, y: 5000 } } );
	assert.equal( view.x, 500 / 0.65 );
	assert.equal( view.y, 5000 - 250 / 0.65 );
} );

test( 'getView stays where it was in a large map when nothing is asked for', () => {
	const view = { x: 4000, y: 3000, scale: 0.65, isMoved: false };
	assert.deepEqual( getView( { view, bounds: large, size } ), view );
} );

test( 'getView leaves a view the reader has moved alone', () => {
	const view = { x: 10, y: 20, scale: 3, isMoved: true };
	assert.deepEqual( getView( { view, bounds: small, size } ), view );
} );

test( "getView goes to what's asked for without changing the reader's zoom", () => {
	const view = { x: 10, y: 20, scale: 3, isMoved: true };
	assert.deepEqual(
		getView( { view, bounds: small, size, target: { x: -50, y: 60 } } ),
		{ x: -50, y: 60, scale: 3, isMoved: true }
	);
} );

test( 'getView comes back to the map when it has shrunk out of view', () => {
	const view = { x: 5000, y: 4000, scale: 3, isMoved: true };
	const { x, y } = getView( { view, bounds: small, size } );
	assert.deepEqual( { x, y }, { x: 200, y: 150 } );
} );

test( 'moveView moves the map as far as the pointer went', () => {
	const view = { x: 0, y: 0, scale: 2, isMoved: false };
	assert.deepEqual( moveView( view, 30, -20, small ), {
		x: -15,
		y: 10,
		scale: 2,
		isMoved: true,
	} );
} );

test( "moveView can't lose the map", () => {
	const view = { x: 0, y: 0, scale: 1, isMoved: false };
	const { x, y } = moveView( view, 9999, -9999, small );
	assert.deepEqual( { x, y }, { x: -200, y: 150 } );
} );

test( 'zoomView keeps what is under the pointer there', () => {
	const view = { x: 0, y: 0, scale: 2, isMoved: false };
	const point = { x: 100, y: 40 };
	const zoomed = zoomView( view, 2, point, { bounds: small, size } );
	assert.equal( zoomed.scale, 4 );
	assert.equal( zoomed.isMoved, true );
	assert.deepEqual( getPlace( zoomed, point ), getPlace( view, point ) );
} );

test( 'zoomView can show all of a large map, and has limits', () => {
	const view = { x: 5000, y: 2500, scale: 0.65, isMoved: false };
	const middle = { x: 0, y: 0 };
	const options = { bounds: large, size };
	assert.ok( zoomView( view, 0.0001, middle, options ).scale <= 0.1 );
	assert.ok( zoomView( view, 0.0001, middle, options ).scale > 0 );
	assert.equal( zoomView( view, 1e6, middle, options ).scale, 0.65 * 8 );
} );

test( 'getViewBox is what fills the screen', () => {
	assert.equal(
		getViewBox( { x: 0, y: 25, scale: 2 }, size ),
		'-250 -100 500 250'
	);
} );

test( 'getWheelZoom enlarges when scrolling up, and more for a pinch', () => {
	const up = getWheelZoom( { deltaY: -10, deltaMode: 0, ctrlKey: false } );
	const pinch = getWheelZoom( { deltaY: -10, deltaMode: 0, ctrlKey: true } );
	assert.ok( up > 1 );
	assert.ok( pinch > up );
	assert.ok(
		getWheelZoom( { deltaY: 10, deltaMode: 0, ctrlKey: false } ) < 1
	);
} );
