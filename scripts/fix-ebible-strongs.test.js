import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	normaliseStrongs,
	normaliseWord,
	lineUp,
	likeness,
	oldWords,
	stripVerse,
	transferVerse,
} from './fix-ebible-strongs.js';

test( 'Strong’s numbers lose leading zeros', () => {
	assert.equal( normaliseStrongs( 'H0430' ), 'H430' );
	assert.equal( normaliseStrongs( 'g25' ), 'G25' );
	assert.equal( normaliseStrongs( 'dvnNm' ), null );
} );

test( 'words are compared without case, punctuation or a possessive', () => {
	assert.equal( normaliseWord( 'God’s' ), 'god' );
	assert.equal( normaliseWord( '“Let' ), 'let' );
	assert.equal( normaliseWord( ',' ), '' );
} );

test( 'words are lined up in order', () => {
	assert.deepEqual(
		lineUp( [ 'a', 'b', 'c', 'd' ], [ 'a', 'x', 'c', 'd' ] ),
		[
			[ 0, 0 ],
			[ 2, 2 ],
			[ 3, 3 ],
		]
	);
	assert.equal( likeness( [ 'a', 'b' ], [ 'a', 'b' ] ), 1 );
	assert.equal( likeness( [ 'a', 'b' ], [ 'c' ] ), 0 );
} );

test( 'stripping keeps the text and anything that isn’t a number', () => {
	assert.deepEqual(
		stripVerse( [
			[ 'In', 'H8064' ],
			[ 'Tekel', 'H4484H4484H8625' ],
			[ 'Lord', 'dvnNm H3068' ],
			[ '.' ],
		] ),
		[ [ 'In' ], [ 'Tekel' ], [ 'Lord', 'dvnNm' ], [ '.' ] ]
	);
} );

test( 'only words in the old copy are tagged, with its phrases', () => {
	const old = oldWords( [
		[ 'In the beginning', 'H7225' ],
		[ 'God', 'H0430' ],
		[ 'created', 'H1254' ],
		[ 'the' ],
		[ 'son, whom', 'H834' ],
	] );
	const verse = [
		[ 'In', 'H8064' ],
		[ 'the', 'H1254' ],
		[ 'beginning', 'H7225' ],
		[ ',' ],
		[ 'God', 'H8064' ],
		[ 'made', 'H1254' ],
		[ 'the', 'H1254' ],
		[ 'son' ],
		[ ',' ],
		[ 'whom', 'H1' ],
		[ 'Lord', 'dvnNm H3068' ],
	];
	assert.deepEqual( transferVerse( verse, old ).verse, [
		[ 'In the beginning', 'H7225' ],
		[ ',' ],
		[ 'God', 'H430' ],
		[ 'made' ],
		[ 'the' ],
		[ 'son, whom', 'H834' ],
		[ 'Lord', 'dvnNm' ],
	] );
} );
