import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const folder = new URL( '../public/bibles/', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( folder ) && 'public/bibles is not checked out';

const getBooks = ( version ) =>
	JSON.parse( readFileSync( new URL( `${ version }.json`, folder ), 'utf8' ) )
		.books;

// The app only splits a tag at spaces and "&", so it looks "G3588,G846" and
// "addedH430" up as if each was one number.
const JOINED = /[GH]\d*,|added[GH]/;

test( "Strong's numbers aren't joined together", { skip }, () => {
	const joined = {};
	for ( const file of readdirSync( folder ) ) {
		if ( ! file.endsWith( '.json' ) ) {
			continue;
		}
		const text = readFileSync( new URL( file, folder ), 'utf8' );
		// Most Bibles have none, and parsing them all is slow.
		if ( ! JOINED.test( text ) ) {
			continue;
		}
		const tags = Object.values( JSON.parse( text ).books ?? {} )
			.flat( 3 )
			.filter( ( word ) => Array.isArray( word ) )
			.map( ( word ) => word[ 1 ] )
			.filter( ( tag ) => JOINED.test( tag ?? '' ) );
		if ( tags.length ) {
			joined[ file ] = `${ tags.length } words, such as ${ tags[ 0 ] }`;
		}
	}
	assert.deepEqual( joined, {} );
} );

test( 'words keep every number they were joined with', { skip }, () => {
	const expected = [
		[ 'MCSB', 'Genesis', 6, 18, 'langa', 'H802 H1121' ],
		[ 'MCSB', 'Judges', 1, 14, 'vueh', 'H5496 H9999' ],
		[ 'hlt2018eb', 'Genesis', 47, 24, 'pali', 'H702 H9998 H3027' ],
		[ 'hltmcsb2019eb', 'Matthew', 10, 10, 'boeh', 'G3361 G3366 G3366' ],
		[ 'francl2022eb', 'Mark', 1, 1, 'de', 'G3588 G3588' ],
		[ 'myajvb1840eb', 'Matthew', 2, 18, 'ဟူသောစကား', 'G3588 G4483' ],
		[ 'myajvb1840eb', 'Revelation of John', 22, 5, 'သူတို့သည် ကမ္ဘာ', 'G1519 G3588 G165 G3588 G165' ],
		[ 'DutSVVA', 'Exodus', 20, 4, 'hetgeen', 'added H834' ],
		[ 'DutSVVA', 'Mark', 4, 31, 'zijn', 'added G2076 G5748' ],
		[ 'SpaRV', 'II Chronicles', 3, 3, 'son las medidas', 'added H4055' ],
	];
	for ( const [ version, book, chapter, verse, text, tag ] of expected ) {
		const words = getBooks( version )[ book ][ chapter - 1 ][ verse - 1 ];
		assert.ok(
			words.some( ( word ) => word[ 0 ] === text && word[ 1 ] === tag ),
			`${ version } ${ book } ${ chapter }:${ verse } ${ text } ${ tag }`
		);
	}
} );

// Most of the numbers on the ASV's added words were wrong: "and" was God.
test( "the ASV's added words have no numbers", { skip }, () => {
	const added = Object.values( getBooks( 'ASV' ) )
		.flat( 3 )
		.map( ( word ) => word?.[ 1 ] )
		.filter( ( tag ) => tag?.startsWith( 'added' ) );
	assert.equal( added.length, 6116 );
	assert.deepEqual( [ ...new Set( added ) ], [ 'added' ] );
} );
