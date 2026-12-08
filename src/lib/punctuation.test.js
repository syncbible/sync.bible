import { test } from 'node:test';
import assert from 'node:assert/strict';

import { startsWithPunctuation } from './punctuation.js';

test( 'startsWithPunctuation attaches punctuation to the word before', () => {
	for ( const word of [ '.', ',', ';', ':', '?', '!', ')', '.”' ] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation attaches closing quotes, brackets and ’s', () => {
	for ( const word of [ '’s', '’', '”', '»', ']', '}' ] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation keeps a space before words and opening quotes', () => {
	for ( const word of [ 'Lord', '“The', '‘Go', '(For', '«Dieu', "'s", '' ] ) {
		assert.equal( startsWithPunctuation( word ), false, word );
	}
} );
