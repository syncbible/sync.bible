import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPENBIBLE_CODES, titleCaseCode } from './books.js';

test( 'titleCaseCode capitalises the first letter, not the number', () => {
	assert.equal( titleCaseCode( 'GEN' ), 'Gen' );
	assert.equal( titleCaseCode( '1SA' ), '1Sa' );
	assert.equal( titleCaseCode( '3JN' ), '3Jn' );
} );

test( 'openbible.com codes for numbered books', () => {
	assert.equal( OPENBIBLE_CODES[ 8 ], '1Sa' );
	assert.equal( OPENBIBLE_CODES[ 45 ], '1Co' );
	assert.equal( OPENBIBLE_CODES[ 63 ], '3Jn' );
	assert.equal( OPENBIBLE_CODES[ 55 ], 'Tts' );
} );
