import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getPlace, restorePlace } from './keep-place.js';

// A scroller with one chapter, its title 50 high, and verses of these heights.
const createScroller = ( heights, scrollTop = 0 ) => {
	const scroller = {
		scrollTop,
		clientHeight: 300,
		getBoundingClientRect: () => ( { top: 60 } ),
	};
	const createElement = ( place, offset ) => ( {
		dataset: { place },
		getBoundingClientRect: () => ( {
			top: 60 + offset - scroller.scrollTop,
		} ),
	} );
	scroller.setHeights = ( newHeights ) => {
		let offset = 50;
		scroller.elements = [ createElement( 'John 3', 0 ) ];
		newHeights.forEach( ( height, index ) => {
			scroller.elements.push(
				createElement( `John 3:${ index + 1 }`, offset )
			);
			offset += height;
		} );
	};
	scroller.setHeights( heights );
	scroller.querySelectorAll = () => scroller.elements;
	scroller.querySelector = ( selector ) =>
		scroller.elements.find(
			( { dataset } ) => selector === `[data-place="${ dataset.place }"]`
		) ?? null;
	return scroller;
};

test( 'finds the first verse that starts in view', () => {
	const scroller = createScroller( [ 100, 100, 100 ], 120 );
	assert.deepEqual( getPlace( scroller ), { name: 'John 3:2', top: 30 } );
} );

test( 'finds the chapter title at the top', () => {
	const scroller = createScroller( [ 100, 100 ] );
	assert.deepEqual( getPlace( scroller ), { name: 'John 3', top: 0 } );
} );

test( 'finds a verse that fills the view', () => {
	const scroller = createScroller( [ 100, 1000, 100 ], 400 );
	assert.deepEqual( getPlace( scroller ), { name: 'John 3:2', top: -250 } );
} );

test( 'keeps the verse in place when the heights change', () => {
	const scroller = createScroller( [ 100, 100, 100 ], 120 );
	const place = getPlace( scroller );
	scroller.setHeights( [ 160, 40, 100 ] );
	restorePlace( scroller, place );
	assert.equal( scroller.scrollTop, 180 );
} );

test( 'does not drift when changing back and forth', () => {
	const scroller = createScroller( [ 100, 100, 100 ], 60 );
	const place = getPlace( scroller );
	// Verse 1 now starts in view as well.
	scroller.setHeights( [ 20, 100, 100 ] );
	const restored = restorePlace( scroller, place );
	const next = getPlace( scroller, restored );
	assert.equal( next.name, 'John 3:2' );
	scroller.setHeights( [ 100, 100, 100 ] );
	restorePlace( scroller, next );
	assert.equal( scroller.scrollTop, 60 );
} );

test( 'finds a new place once it has been scrolled', () => {
	const scroller = createScroller( [ 100, 100, 100 ], 60 );
	const restored = restorePlace( scroller, getPlace( scroller ) );
	scroller.scrollTop = 160;
	assert.equal( getPlace( scroller, restored ).name, 'John 3:3' );
} );

test( 'uses the last verse before one that is missing', () => {
	const scroller = createScroller( [ 100, 100, 100 ], 240 );
	const place = getPlace( scroller );
	assert.equal( place.name, 'John 3:3' );
	scroller.setHeights( [ 100, 100 ] );
	restorePlace( scroller, place );
	assert.equal( scroller.scrollTop, 140 );
} );
