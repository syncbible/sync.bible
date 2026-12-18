import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

import { moveGrammarCodes, stringifyLike } from './move-grammar-codes.js';

test( 'grammar codes move from the Strong’s numbers to the third field', () => {
	assert.deepEqual( moveGrammarCodes( [ 'schiep', 'H1254 H8804' ] ), [
		'schiep',
		'H1254',
		'TH8804',
	] );
	assert.deepEqual( moveGrammarCodes( [ 'gewon', 'G1080 G5656' ] ), [
		'gewon',
		'G1080',
		'TG5656',
	] );
	assert.deepEqual( moveGrammarCodes( [ '創造', 'H1254 H8804 H853' ] ), [
		'創造',
		'H1254 H853',
		'TH8804',
	] );
	assert.deepEqual( moveGrammarCodes( [ 'zijn', 'added G2076 G5748' ] ), [
		'zijn',
		'added G2076',
		'TG5748',
	] );
} );

test( 'codes already written as TH… are moved too', () => {
	assert.deepEqual( moveGrammarCodes( [ '敬拜', 'H9001 H7812 TH8692' ] ), [
		'敬拜',
		'H9001 H7812',
		'TH8692',
	] );
} );

test( 'several codes keep their order', () => {
	assert.deepEqual(
		moveGrammarCodes( [ '拿住', 'G2902 G5660 G1210 G5656 G846' ] ),
		[ '拿住', 'G2902 G1210 G846', 'TG5660 TG5656' ]
	);
} );

test( 'moved codes go before the grammar the word already has', () => {
	assert.deepEqual(
		moveGrammarCodes( [ '捏造', 'G5574 G5740 G3004', 'V-AAS' ] ),
		[ '捏造', 'G5574 G3004', 'TG5740 V-AAS' ]
	);
} );

test( 'a word with only a code keeps an empty Strong’s field, like the KJV', () => {
	assert.deepEqual( moveGrammarCodes( [ '了', 'H8799' ] ), [
		'了',
		'',
		'TH8799',
	] );
} );

test( 'real Strong’s numbers and the Chinese prefixes stay', () => {
	for ( const word of [
		[ '起初', 'H9002 H7225' ],
		[ 'x', 'H8674' ],
		[ 'x', 'G5624' ],
		[ '又行', 'H6213 H87899' ],
		[ 'x', 'dvnNm H3068' ],
		[ 'x', 'added' ],
		[ ',' ],
		[ 'x', 'G1080', 'V-AAI' ],
	] ) {
		assert.deepEqual( moveGrammarCodes( word ), word );
	}
} );

test( 'the first and last codes of each range are moved', () => {
	assert.deepEqual( moveGrammarCodes( [ 'x', 'H1 H8675' ] ), [
		'x',
		'H1',
		'TH8675',
	] );
	assert.deepEqual( moveGrammarCodes( [ 'x', 'H1 H8999' ] ), [
		'x',
		'H1',
		'TH8999',
	] );
	assert.deepEqual( moveGrammarCodes( [ 'x', 'G1 G5625' ] ), [
		'x',
		'G1',
		'TG5625',
	] );
	assert.deepEqual( moveGrammarCodes( [ 'x', 'G1 G5999' ] ), [
		'x',
		'G1',
		'TG5999',
	] );
} );

test( 'files are written with the spacing they had', () => {
	const value = { a: [ [ '起初', 'H1' ], null, 2 ], b: 'say "hi"\n' };
	const spaced = '{"a": [["起初", "H1"], null, 2], "b": "say \\"hi\\"\\n"}';
	const compact = JSON.stringify( value );
	assert.equal( stringifyLike( spaced, value ), spaced );
	assert.equal( stringifyLike( compact, value ), compact );
} );

const folder = new URL( '../public/bibles/', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( folder ) && 'public/bibles is not checked out';

const getBooks = ( version ) =>
	JSON.parse( readFileSync( new URL( `${ version }.json`, folder ), 'utf8' ) )
		.books;

const VERSIONS = [ 'DutSVVA', 'ChiUn', 'ChiUns' ];

test(
	'these Bibles have no grammar codes in their Strong’s numbers',
	{ skip },
	() => {
		const found = {};
		for ( const version of VERSIONS ) {
			const tags = Object.values( getBooks( version ) )
				.flat( 3 )
				.filter( ( word ) => Array.isArray( word ) && word[ 1 ] )
				.filter( ( word ) => moveGrammarCodes( word ) !== word )
				.map( ( word ) => word[ 1 ] );
			if ( tags.length ) {
				found[
					version
				] = `${ tags.length } words, such as ${ tags[ 0 ] }`;
			}
		}
		assert.deepEqual( found, {} );
	}
);

test( 'their grammar codes are in the third field', { skip }, () => {
	const expected = [
		[ 'DutSVVA', 'Genesis', 1, 1, [ 'schiep', 'H1254', 'TH8804' ] ],
		[ 'DutSVVA', 'Matthew', 1, 2, [ 'gewon', 'G1080', 'TG5656' ] ],
		[ 'DutSVVA', 'Mark', 4, 31, [ 'zijn', 'added G2076', 'TG5748' ] ],
		[ 'ChiUn', 'Genesis', 1, 1, [ '起初', 'H9002 H7225' ] ],
		[ 'ChiUn', 'Genesis', 1, 1, [ '創造', 'H1254 H853', 'TH8804' ] ],
		[ 'ChiUns', 'Genesis', 1, 1, [ '创造', 'H1254 H853', 'TH8804' ] ],
		[ 'ChiUns', 'I Samuel', 1, 3, [ '敬拜', 'H9001 H7812', 'TH8692' ] ],
		// The Robinson codes are from CrossWire's version 3.1 of the modules.
		[ 'ChiUn', 'Matthew', 1, 2, [ '生', 'G1080', 'V-AAI' ] ],
		[ 'ChiUns', 'Matthew', 1, 2, [ '生', 'G1080', 'V-AAI' ] ],
		[ 'ChiUn', 'Matthew', 1, 18, [ '懷了', 'G2192 G1722', 'TG5723' ] ],
		[
			'ChiUn',
			'Matthew',
			5,
			11,
			[ '捏造', 'G5574 G3004', 'TG5740 V-AAS' ],
		],
		[ 'ChiUns', 'Matthew', 1, 24, [ '就遵著', 'G5613 G4160', 'V-AAI' ] ],
		// Version 3.1 has different words here, so its grammar isn't used.
		[ 'ChiUn', 'Luke', 8, 12, [ '聽了', 'G191', 'V-PAP' ] ],
		[ 'ChiUns', 'Luke', 8, 12, [ '听了', 'G191', 'TG5723' ] ],
	];
	const books = Object.fromEntries(
		VERSIONS.map( ( version ) => [ version, getBooks( version ) ] )
	);
	for ( const [ version, book, chapter, verse, word ] of expected ) {
		assert.deepEqual(
			books[ version ][ book ][ chapter - 1 ][ verse - 1 ].find(
				( [ text ] ) => text === word[ 0 ]
			),
			word,
			`${ version } ${ book } ${ chapter }:${ verse }`
		);
	}
} );
