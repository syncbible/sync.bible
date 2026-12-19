import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { correctBible } from './correct-bibles.js';

const makeBible = ( ...words ) => ( { books: { Luke: [ [ words ] ] } } );
const verseOf = ( bible ) => bible.books.Luke[ 0 ][ 0 ];
const nearCorrection = {
	book: 'Luke',
	chapter: 1,
	verse: 1,
	from: [ [ 'near', 'G' ] ],
	to: [ [ 'near', 'G1448' ] ],
};

test( 'a correction replaces the words it expects', () => {
	const bible = makeBible( [ 'drawing' ], [ 'near', 'G' ], [ '.' ] );
	assert.equal( correctBible( bible, [ nearCorrection ] ), 1 );
	assert.deepEqual( verseOf( bible ), [
		[ 'drawing' ],
		[ 'near', 'G1448' ],
		[ '.' ],
	] );
} );

test( 'correcting a Bible again changes nothing', () => {
	const bible = makeBible( [ 'near', 'G' ] );
	correctBible( bible, [ nearCorrection ] );
	assert.equal( correctBible( bible, [ nearCorrection ] ), 0 );
	assert.deepEqual( verseOf( bible ), [ [ 'near', 'G1448' ] ] );
} );

test( 'a correction can split, join or remove words', () => {
	const bible = makeBible( [ ',' ], [ 'The' ], [ 'slave to', 'G1401' ] );
	correctBible( bible, [
		{ ...nearCorrection, from: [ [ ',' ], [ 'The' ] ], to: [ [ 'The' ] ] },
		{
			...nearCorrection,
			from: [ [ 'slave to', 'G1401' ] ],
			to: [ [ 'slave', 'G1401' ], [ 'to' ] ],
		},
	] );
	assert.deepEqual( verseOf( bible ), [
		[ 'The' ],
		[ 'slave', 'G1401' ],
		[ 'to' ],
	] );
} );

test( 'only the word with the mistake is corrected', () => {
	const bible = makeBible( [ 'what', 'G5101' ], [ 'what', 'G' ] );
	correctBible( bible, [
		{
			...nearCorrection,
			from: [ [ 'what', 'G' ] ],
			to: [ [ 'what', 'G5101' ] ],
		},
	] );
	assert.deepEqual( verseOf( bible ), [
		[ 'what', 'G5101' ],
		[ 'what', 'G5101' ],
	] );
} );

test( 'words that have changed stop every correction', () => {
	const bible = makeBible( [ 'near', 'G' ], [ 'him', 'G846' ] );
	const before = structuredClone( bible );
	assert.throws(
		() =>
			correctBible( bible, [
				nearCorrection,
				{
					...nearCorrection,
					from: [ [ 'her', 'G' ] ],
					to: [ [ 'her', 'G846' ] ],
				},
			] ),
		/Luke 1:1.*her/
	);
	assert.deepEqual( bible, before );
} );

test( 'a correction that fits two places, or no verse, is refused', () => {
	assert.throws(
		() =>
			correctBible( makeBible( [ 'near', 'G' ], [ 'near', 'G' ] ), [
				nearCorrection,
			] ),
		/Luke 1:1/
	);
	assert.throws(
		() =>
			correctBible( makeBible( [ 'near', 'G' ] ), [
				{ ...nearCorrection, chapter: 9 },
			] ),
		/Luke 9:1/
	);
} );

const file = new URL( '../public/bibles/ESV.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where this test is skipped.
const skip = ! existsSync( file ) && 'ESV.json is not checked out';

test( 'the ESV has all its corrections', { skip }, () => {
	const corrections = JSON.parse(
		readFileSync(
			new URL( './data/corrections/ESV.json', import.meta.url ),
			'utf8'
		)
	);
	const bible = JSON.parse( readFileSync( file, 'utf8' ) );
	assert.equal( correctBible( bible, corrections ), 0 );
} );
