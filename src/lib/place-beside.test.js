import { test } from 'node:test';
import assert from 'node:assert/strict';

import { chooseSide, placeBeside } from './place-beside.js';

const AREA = { left: 0, top: 60, right: 1000, bottom: 760 };
const SIZES = { gap: 24, margin: 16, maxWidth: 480, minWidth: 260 };
// A dot 10px across, its centre at (x, y).
const dotAt = ( x, y ) => ( {
	left: x - 5,
	right: x + 5,
	top: y - 5,
	bottom: y + 5,
	height: 10,
} );

test( 'chooseSide puts the panel to the right when it fits there', () => {
	assert.deepEqual( chooseSide( dotAt( 100, 300 ), AREA, SIZES ), {
		isRight: true,
		width: 480,
	} );
} );

test( 'chooseSide puts the panel to the left when only that side fits', () => {
	assert.deepEqual( chooseSide( dotAt( 900, 300 ), AREA, SIZES ), {
		isRight: false,
		width: 480,
	} );
} );

test( 'chooseSide narrows the panel to the roomier side', () => {
	// 1000 - 16 - 505 - 24 = 455 to the right, 495 - 24 - 16 = 455 to the left.
	assert.deepEqual( chooseSide( dotAt( 500, 300 ), AREA, SIZES ), {
		isRight: true,
		width: 455,
	} );
	// 1000 - 16 - 545 - 24 = 415 to the right, 535 - 24 - 16 = 495 to the left.
	assert.deepEqual( chooseSide( dotAt( 540, 300 ), AREA, SIZES ), {
		isRight: false,
		width: 480,
	} );
} );

test( 'chooseSide keeps the panel at least its narrowest', () => {
	const small = { left: 0, top: 60, right: 375, bottom: 760 };
	assert.equal( chooseSide( dotAt( 187, 300 ), small, SIZES ).width, 260 );
} );

test( 'placeBeside sits the panel beside the word, a little above it', () => {
	const size = { width: 480, height: 200 };
	assert.deepEqual(
		placeBeside( dotAt( 100, 300 ), true, size, AREA, SIZES ),
		{ left: 129, top: 276 }
	);
	assert.deepEqual(
		placeBeside( dotAt( 900, 300 ), false, size, AREA, SIZES ),
		{ left: 391, top: 276 }
	);
} );

test( 'placeBeside keeps the panel within the area', () => {
	const size = { width: 480, height: 400 };
	// Pushed up from the bottom, and down from the top.
	assert.equal(
		placeBeside( dotAt( 100, 700 ), true, size, AREA, SIZES ).top,
		344
	);
	assert.equal(
		placeBeside( dotAt( 100, 50 ), true, size, AREA, SIZES ).top,
		76
	);
	// Pushed in from either side.
	assert.equal(
		placeBeside( dotAt( 990, 300 ), true, size, AREA, SIZES ).left,
		504
	);
	assert.equal(
		placeBeside( dotAt( 10, 300 ), false, size, AREA, SIZES ).left,
		16
	);
} );
