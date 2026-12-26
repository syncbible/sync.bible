import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getBall, sortShared } from './balls.js';
import { getWords } from './explore.js';

const file = new URL( '../../../public/bibles/original.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where the test that needs them is
// skipped.
const skip = ! existsSync( file ) && 'public/bibles is not checked out';

const look = ( strongs ) => Object.values( getBall( strongs ) ).join();

test( 'a word always has the same ball', () => {
	assert.deepEqual( getBall( 'H738' ), getBall( 'H738' ) );
	assert.notEqual( look( 'H738' ), look( 'H1677' ) );
} );

test( 'a Hebrew and a Greek word with the same number differ', () => {
	assert.notEqual( look( 'H738' ), look( 'G738' ) );
} );

test( 'few verses have two words that look the same', { skip }, () => {
	const { books } = JSON.parse( readFileSync( file ) );
	const verses = [ ...getWords( books ).wordsAt.values() ];
	const alike = verses.filter(
		( words ) => new Set( words.map( look ) ).size < words.length
	);
	const share = alike.length / verses.length;
	assert.ok( share < 0.1, `${ ( share * 100 ).toFixed( 1 ) }% do` );
} );

test( 'the balls that are shared come first', () => {
	assert.deepEqual( sortShared( [ 'H1', 'H2', 'H3' ], [ 'H3' ] ), [
		'H3',
		'H1',
		'H2',
	] );
} );
