import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { animateScroll } from './animate-scroll.js';

let frames, time;

beforeEach( () => {
	frames = new Map();
	time = 1000;
	let id = 0;
	globalThis.requestAnimationFrame = ( callback ) => {
		frames.set( ++id, callback );
		return id;
	};
	globalThis.cancelAnimationFrame = ( frame ) => frames.delete( frame );
} );

afterEach( () => {
	delete globalThis.requestAnimationFrame;
	delete globalThis.cancelAnimationFrame;
} );

// Run the frames for this many milliseconds, 10 at a time.
const run = ( duration, onFrame = () => {} ) => {
	for ( const end = time + duration; time < end; time += 10 ) {
		onFrame( time - 1000 );
		const callbacks = [ ...frames.values() ];
		frames.clear();
		callbacks.forEach( ( callback ) => callback( time ) );
	}
};

test( 'scrolls smoothly to the target, then stops', () => {
	const scroller = { scrollTop: 100 };
	animateScroll( scroller, () => 500 );
	run( 100 );
	assert.ok( scroller.scrollTop > 100 && scroller.scrollTop < 500 );
	run( 400 );
	assert.equal( scroller.scrollTop, 500 );
	assert.equal( frames.size, 0 );
} );

test( 'follows a target that moves during the scroll', () => {
	const scroller = { scrollTop: 100 };
	let target = 500;
	animateScroll( scroller, () => target );
	run( 500, ( elapsed ) => {
		target = 500 + Math.min( elapsed, 200 ) * 10;
	} );
	assert.equal( scroller.scrollTop, 2500 );
} );

test( 'follows a target that moves just after the scroll', () => {
	const scroller = { scrollTop: 100 };
	let target = 500;
	animateScroll( scroller, () => target );
	run( 500, ( elapsed ) => {
		target = elapsed < 240 ? 500 : 560;
	} );
	assert.equal( scroller.scrollTop, 560 );
} );

test( 'does not undo scrolling by the reader once it has arrived', () => {
	const scroller = { scrollTop: 100 };
	animateScroll( scroller, () => 500 );
	run( 220 );
	assert.equal( scroller.scrollTop, 500 );
	scroller.scrollTop = 800;
	run( 300 );
	assert.equal( scroller.scrollTop, 800 );
} );

test( 'can be stopped', () => {
	const scroller = { scrollTop: 100 };
	const stop = animateScroll( scroller, () => 500 );
	run( 50 );
	const { scrollTop } = scroller;
	stop();
	run( 500 );
	assert.ok( scrollTop > 100 );
	assert.equal( scroller.scrollTop, scrollTop );
} );
