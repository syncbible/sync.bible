import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getVersesToReveal, getWordListRows } from './word-list-rows.js';

// John 3 has 36 verses, Ruth 1 has 22.
const VERSES = { 'John.3': 36, 'Ruth.1': 22 };
const numberOfVerses = ( { book, chapter } ) => VERSES[ book + '.' + chapter ];

test( 'getWordListRows shows each match with the verse either side', () => {
	assert.deepEqual(
		getWordListRows( [ 'John.3.16', 'John.3.30' ], [], numberOfVerses ),
		[
			'John.3.15',
			'John.3.16',
			'John.3.17',
			'John.3.29',
			'John.3.30',
			'John.3.31',
		]
	);
} );

test( 'getWordListRows keeps the verses either side within the chapter', () => {
	assert.deepEqual(
		getWordListRows( [ 'John.3.1', 'John.3.36' ], [], numberOfVerses ),
		[ 'John.3.1', 'John.3.2', 'John.3.35', 'John.3.36' ]
	);
} );

test( 'getWordListRows adds the verses revealed, in Bible order', () => {
	assert.deepEqual(
		getWordListRows(
			[ 'John.3.16', 'Ruth.1.16' ],
			[ 'John.3.12', 'John.3.13', 'John.3.14', 'Ruth.1.18' ],
			numberOfVerses
		),
		[
			'Ruth.1.15',
			'Ruth.1.16',
			'Ruth.1.17',
			'Ruth.1.18',
			'John.3.12',
			'John.3.13',
			'John.3.14',
			'John.3.15',
			'John.3.16',
			'John.3.17',
		]
	);
} );

test( 'getWordListRows lists a verse once', () => {
	assert.deepEqual(
		getWordListRows(
			[ 'John.3.16', 'John.3.17' ],
			[ 'John.3.15', 'John.3.18' ],
			numberOfVerses
		),
		[ 'John.3.15', 'John.3.16', 'John.3.17', 'John.3.18' ]
	);
} );

test( 'getVersesToReveal shows the 3 verses just before a verse', () => {
	assert.deepEqual(
		getVersesToReveal( { book: 'John', chapter: 3, from: 1, to: 14 } ),
		[ 'John.3.12', 'John.3.13', 'John.3.14' ]
	);
} );

test( 'getVersesToReveal shows fewer when fewer are hidden', () => {
	assert.deepEqual(
		getVersesToReveal( { book: 'John', chapter: 3, from: 13, to: 14 } ),
		[ 'John.3.13', 'John.3.14' ]
	);
} );

test( 'getVersesToReveal shows the 3 verses after the end of a chapter', () => {
	assert.deepEqual(
		getVersesToReveal( {
			book: 'John',
			chapter: 3,
			from: 32,
			to: 36,
			fromStart: true,
		} ),
		[ 'John.3.32', 'John.3.33', 'John.3.34' ]
	);
	assert.deepEqual(
		getVersesToReveal( {
			book: 'John',
			chapter: 3,
			from: 35,
			to: 36,
			fromStart: true,
		} ),
		[ 'John.3.35', 'John.3.36' ]
	);
} );

test( 'getWordListRows shows no verses revealed when nothing matches', () => {
	assert.deepEqual(
		getWordListRows( [], [ 'John.3.12', 'John.3.13' ], numberOfVerses ),
		[]
	);
} );

test( 'getWordListRows shows verses revealed only in chapters with a match', () => {
	assert.deepEqual(
		getWordListRows(
			[ 'John.3.16' ],
			[ 'John.3.12', 'Ruth.1.18' ],
			numberOfVerses
		),
		[ 'John.3.12', 'John.3.15', 'John.3.16', 'John.3.17' ]
	);
} );
