import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const file = new URL( '../public/bibles/engNET2016eb.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( file ) && 'engNET2016eb.json is not checked out';
const net = skip ? {} : JSON.parse( readFileSync( file, 'utf8' ) );
const books = net.books;

const isName = ( [ , tag ] ) => /\bdvnNm\b/.test( tag ?? '' );
const getNumber = ( [ , tag ] ) => tag?.match( /\b[GH]\d+\b/ )?.[ 0 ] ?? null;
const getWords = () =>
	Object.values( books ).flat( 2 ).flat().filter( Array.isArray );

// Later versions of the module were tagged by machine, which lost every number
// below 1000: Genesis 1:1's "God" was "heavens".
test( 'engNET2016eb is converted from version 35.23', { skip }, () => {
	assert.equal( net.meta.swordVersion, '35.23' );
	assert.deepEqual( books.Genesis[ 0 ][ 0 ][ 1 ], [ 'God', 'H430' ] );
} );

// The module has numbers written as text after their word: Lord|strong="H3069".
test( "engNET2016eb's text has no Strong's numbers in it", { skip }, () => {
	const leaked = getWords().filter( ( [ text ] ) => /strong=/.test( text ) );
	assert.deepEqual( leaked, [] );
} );

// The module gives punctuation the number of a word near it: "!" was "was".
test( 'engNET2016eb punctuation has no numbers', { skip }, () => {
	const numbered = getWords().filter(
		( word ) => ! /[\p{L}\p{N}]/u.test( word[ 0 ] ) && getNumber( word )
	);
	assert.deepEqual( numbered, [] );
	assert.deepEqual( books.Genesis[ 0 ][ 30 ].slice( 7, 9 ), [
		[ 'good', 'H2896' ],
		[ '!' ],
	] );
} );

test( "engNET2016eb divine names have the module's numbers", { skip }, () => {
	const expected = [
		[ 'Genesis', 2, 4, [ 'H3068' ] ],
		[ 'Exodus', 15, 2, [ 'H3050' ] ],
		[ 'Malachi', 4, 3, [ 'H3068' ] ],
		// The Hebrew has H3068 here, and H3069 in Jeremiah 1:6, but these
		// are the module's numbers.
		[ 'Leviticus', 1, 11, [ 'H3069' ] ],
		[ 'Jeremiah', 1, 6, [ 'H136' ] ],
		// The module has no number for the second "I am".
		[ 'Exodus', 3, 14, [ 'H1961', null, 'H1961' ] ],
	];
	for ( const [ book, chapter, verse, numbers ] of expected ) {
		assert.deepEqual(
			books[ book ][ chapter - 1 ][ verse - 1 ]
				.filter( isName )
				.map( getNumber ),
			numbers,
			`${ book } ${ chapter }:${ verse }`
		);
	}
	const names = getWords().filter( isName );
	assert.equal( names.length, 6823 );
	assert.equal( names.filter( getNumber ).length, 6635 );
} );

// Genesis 3:11 has "the Lord God said|strong="H0559"".
test( 'engNET2016eb words after a divine name keep their numbers', { skip }, () => {
	assert.deepEqual( books.Genesis[ 2 ][ 10 ][ 3 ], [ 'said', 'H559' ] );
} );
