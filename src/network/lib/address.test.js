import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readAddress, writeAddress } from './address.js';

test( 'the address keeps what is shown', () => {
	[
		{ language: 'H', word: null, isAround: false },
		{ language: 'G', word: null, isAround: false },
		{ language: 'H', word: 'H738', isAround: false },
		{ language: 'G', word: 'G26', isAround: true },
	].forEach( ( page ) =>
		assert.deepEqual( readAddress( writeAddress( page ) ), page )
	);
} );

test( "a word's own language is the one shown", () => {
	assert.equal( readAddress( '?word=g26' ).language, 'G' );
	assert.equal( readAddress( '?word=g26' ).word, 'G26' );
	assert.equal( readAddress( '?language=greek&word=H738' ).language, 'H' );
} );

test( 'anything else shows all the Hebrew words', () => {
	[ '', '?word=lion', '?language=latin', '?around=1' ].forEach( ( search ) =>
		assert.deepEqual( readAddress( search ), {
			language: 'H',
			word: null,
			isAround: false,
		} )
	);
} );
