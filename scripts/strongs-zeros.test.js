import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const folder = new URL( '../public/bibles/', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( folder ) && 'public/bibles is not checked out';

const getBooks = ( version ) =>
	JSON.parse( readFileSync( new URL( `${ version }.json`, folder ), 'utf8' ) )
		.books;

// The app looks words up by number, and the dictionary has G976, not G0976.
// H0 and G0 are allowed, as they mark words that have no number.
test( "no Strong's number starts with a zero", { skip }, () => {
	const padded = {};
	for ( const file of readdirSync( folder ) ) {
		if ( ! file.endsWith( '.json' ) ) {
			continue;
		}
		const text = readFileSync( new URL( file, folder ), 'utf8' );
		// Most Bibles have none, and parsing them all is slow.
		if ( ! /[GH]0+[1-9]/.test( text ) ) {
			continue;
		}
		const tags = Object.values( JSON.parse( text ).books )
			.flat( 3 )
			.filter( ( word ) => Array.isArray( word ) )
			.map( ( word ) => word[ 1 ] )
			.filter( ( tag ) => /[GH]0+[1-9]/.test( tag ?? '' ) );
		if ( tags.length ) {
			padded[ file ] = `${ tags.length } words, such as ${ tags[ 0 ] }`;
		}
	}
	assert.deepEqual( padded, {} );
} );

test( "words have the numbers in Strong's dictionary", { skip }, () => {
	const expected = [
		[ 'engKJV2006eb', 'Matthew', 1, 1, 'book', 'G976' ],
		[ 'engKJV2006eb', 'Luke', 10, 30, 'man', 'added G444' ],
		[ 'spaRV1909eb', 'Genesis', 2, 24, 'á su padre', 'H1' ],
		[ 'MorphGNT', 'Matthew', 1, 1, 'Βίβλος', 'G976' ],
		[ 'ChiUns', 'I Samuel', 1, 2, '没有', 'H369' ],
		[ 'ChiUns', 'I Samuel', 1, 2, '他有', 'H9001' ],
		// A word with no number keeps its H0.
		[ 'ChiUns', 'Genesis', 2, 9, '使', 'H6779 H0' ],
	];
	for ( const [ version, book, chapter, verse, text, tag ] of expected ) {
		const words = getBooks( version )[ book ][ chapter - 1 ][ verse - 1 ];
		assert.equal(
			words.find( ( [ word ] ) => word === text )?.[ 1 ],
			tag,
			`${ version } ${ book } ${ chapter }:${ verse } ${ text }`
		);
	}
} );
