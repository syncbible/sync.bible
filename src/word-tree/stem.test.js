import { test } from 'node:test';
import assert from 'node:assert/strict';

import { stem } from './stem.js';

test( 'stem leaves one word vertically and curves into the next', () => {
	assert.equal(
		stem( { x: 0, y: 0 }, { x: 100, y: -150 } ),
		'M0,0C0,-75 100,-75 100,-150'
	);
} );
