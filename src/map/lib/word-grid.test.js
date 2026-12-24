import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getBlockVerse, getWordGrid } from './word-grid.js';

// Out of order, as original.json can be, with a verse that's missing.
const text = {
	John: [
		[
			[
				[ 'Ἐν', 'G1722' ],
				[ 'ἀρχῇ', 'G746' ],
			],
		],
	],
	Genesis: [
		[
			[
				[ 'ב/ראשית', 'Hb/H7225' ],
				[ 'ברא', 'H1254' ],
			],
			null,
			[
				[ 'ל/ו', 'Hl' ],
				[ 'ו/ברא', 'Hc/H1254' ],
			],
		],
	],
};

test( 'every word has a block, from Genesis to Revelation', () => {
	const { numbers } = getWordGrid( text );
	// A prefix with no word of its own has a block, but no number.
	assert.deepEqual( numbers, [
		'H7225',
		'H1254',
		null,
		'H1254',
		'G1722',
		'G746',
	] );
} );

test( "a word's blocks are found by its number", () => {
	const { blocks } = getWordGrid( text );
	assert.deepEqual( blocks.get( 'H1254' ), [ 1, 3 ] );
	assert.deepEqual( blocks.get( 'G746' ), [ 5 ] );
	assert.equal( blocks.has( 'Hl' ), false );
	assert.equal( blocks.has( null ), false );
} );

test( "a block's verse and its place in it are found", () => {
	const { verses } = getWordGrid( text );
	const find = ( index ) => {
		const { reference, start } = getBlockVerse( verses, index );
		return [
			`${ reference.book } ${ reference.chapter }:${ reference.verse }`,
			index - start,
		];
	};
	assert.deepEqual( find( 0 ), [ 'Genesis 1:1', 0 ] );
	assert.deepEqual( find( 1 ), [ 'Genesis 1:1', 1 ] );
	// Not the missing verse before it.
	assert.deepEqual( find( 2 ), [ 'Genesis 1:3', 0 ] );
	assert.deepEqual( find( 5 ), [ 'John 1:1', 1 ] );
} );
