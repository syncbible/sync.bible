import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getReferencePosition } from './cross-references.js';
import { getLinkColor } from './link-color.js';

const at = ( book, chapter, verse ) =>
	getReferencePosition( { book, chapter, verse } );

// In degrees: 0 is red, 60 yellow, 120 green, 240 blue and 300 pink.
const getHue = ( [ red, green, blue ] ) => {
	const most = Math.max( red, green, blue );
	const range = most - Math.min( red, green, blue );
	let hue = ( red - green ) / range + 4;
	if ( most === red ) {
		hue = ( green - blue ) / range;
	} else if ( most === green ) {
		hue = ( blue - red ) / range + 2;
	}
	return ( hue * 60 + 360 ) % 360;
};

const genesis = at( 'Genesis', 1, 1 );
const hueTo = ( ...verse ) => getHue( getLinkColor( genesis, at( ...verse ) ) );
const isBetween = ( hue, least, most ) =>
	assert.ok( hue >= least && hue <= most, String( hue ) );

test( 'links within a book are the same red, however long it is', () => {
	const red = getLinkColor( genesis, at( 'Genesis', 1, 2 ) );
	const hue = getHue( red );
	assert.ok( hue > 350 || hue < 10, String( hue ) );
	assert.deepEqual( getLinkColor( genesis, at( 'Genesis', 50, 26 ) ), red );
	assert.deepEqual(
		getLinkColor( at( 'Psalms', 1, 1 ), at( 'Psalms', 150, 6 ) ),
		red
	);
} );

test( 'links go through the rainbow the further apart they are', () => {
	isBetween( hueTo( 'Exodus', 20, 11 ), 12, 35 );
	isBetween( hueTo( 'Psalms', 33, 6 ), 42, 62 );
	isBetween( hueTo( 'Malachi', 3, 1 ), 200, 230 );
	isBetween( hueTo( 'Revelation of John', 22, 13 ), 305, 335 );
} );

test( 'books that are next to each other are not the red of one book', () => {
	const [ last, first ] = [ at( 'Jude', 1, 25 ), at( 'Jude', 1, 25 ) + 1 ];
	isBetween( getHue( getLinkColor( last, first ) ), 10, 25 );
} );

test( "a link's colour is the same whichever way it goes", () => {
	const john = at( 'John', 3, 16 );
	assert.deepEqual(
		getLinkColor( genesis, john ),
		getLinkColor( john, genesis )
	);
} );
