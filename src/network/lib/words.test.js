import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getWords, MOST_VERSES } from './words.js';

const { books } = JSON.parse(
	readFileSync(
		new URL( '../../../public/bibles/original.json', import.meta.url )
	)
);
const { versesWith, wordsAt } = getWords( books );

test( 'words that carry meaning are included', () => {
	// Lion, bear, feed and peace in Hebrew, and light in Greek.
	[ 'H738', 'H1677', 'H7462', 'H7965', 'G5457' ].forEach( ( strongs ) =>
		assert.ok( versesWith.has( strongs ), strongs )
	);
} );

test( "very common words, joining words and words used once aren't", () => {
	// Said and behold in Hebrew, and until and which in Greek.
	[ 'H559', 'H2009', 'G2193', 'G3748' ].forEach( ( strongs ) =>
		assert.ok( ! versesWith.has( strongs ), strongs )
	);
	versesWith.forEach( ( verses, strongs ) => {
		assert.ok( verses.length > 1, strongs );
		assert.ok( verses.length <= MOST_VERSES, strongs );
	} );
} );

test( 'verses and words lead to each other', () => {
	const words = wordsAt.get( 'I Samuel.17.34' );
	assert.ok( words.includes( 'H738' ) );
	words.forEach( ( strongs ) =>
		assert.ok( versesWith.get( strongs ).includes( 'I Samuel.17.34' ) )
	);
} );
