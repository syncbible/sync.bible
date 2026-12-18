import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const net = new URL( '../public/bibles/engNET2016eb.json', import.meta.url );
const original = new URL( '../public/bibles/original.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip =
	! ( existsSync( net ) && existsSync( original ) ) &&
	'engNET2016eb.json or original.json is not checked out';
const load = ( file ) =>
	skip ? {} : JSON.parse( readFileSync( file, 'utf8' ) ).books;
const books = load( net );
const hebrew = load( original );

const isName = ( [ , tag ] ) => /\bdvnNm\b/.test( tag ?? '' );
const getNumbers = ( words ) =>
	words.flatMap( ( [ , tag ] ) => tag?.match( /\b[GH]\d+\b/g ) ?? [] );

// Calls back with each verse that has divine names, and its Hebrew.
const forEachNamedVerse = ( callback ) => {
	for ( const [ book, chapters ] of Object.entries( books ) ) {
		chapters.forEach( ( verses, chapter ) =>
			verses.forEach( ( words, verse ) => {
				const names = ( words ?? [] ).filter( isName );
				if ( names.length ) {
					callback(
						`${ book } ${ chapter + 1 }:${ verse + 1 }`,
						names,
						getNumbers( hebrew[ book ][ chapter ][ verse ] )
					);
				}
			} )
		);
	}
};

// The copy its numbers came from had no divine names, so they got none.
test( 'engNET2016eb divine names have their numbers', { skip }, () => {
	const expected = [
		[ 'Genesis', 2, 4, [ 'H3068' ] ],
		[ 'Genesis', 15, 2, [ 'H3069' ] ],
		// "I am" was tagged H3541H1961, two numbers run together.
		[ 'Exodus', 3, 14, [ 'H1961', 'H1961', 'H1961' ] ],
		[ 'Exodus', 15, 2, [ 'H3050' ] ],
		[ 'Psalms', 23, 1, [ 'H3068' ] ],
		[ 'Malachi', 4, 3, [ 'H3068' ] ],
		// The module has H3069 here, but the Hebrew has H3068.
		[ 'Leviticus', 1, 11, [ 'H3068' ] ],
		// The module swaps the numbers of "Lord GOD".
		[ 'Jeremiah', 1, 6, [ 'H3069' ] ],
		// A different Hebrew word, though the NET has the same one.
		[ 'Job', 28, 28, [ 'H136' ] ],
		// The first "Lord" is only "he" in the Hebrew.
		[ 'I Kings', 19, 11, [ null, ...Array( 5 ).fill( 'H3068' ) ] ],
	];
	for ( const [ book, chapter, verse, numbers ] of expected ) {
		assert.deepEqual(
			books[ book ][ chapter - 1 ][ verse - 1 ]
				.filter( isName )
				.map( ( name ) => getNumbers( [ name ] )[ 0 ] ?? null ),
			numbers,
			`${ book } ${ chapter }:${ verse }`
		);
	}
} );

test( "engNET2016eb divine names' numbers are in the Hebrew", { skip }, () => {
	const wrong = [];
	let count = 0;
	forEachNamedVerse( ( reference, names, inHebrew ) => {
		for ( const number of getNumbers( names ) ) {
			count++;
			if ( ! inHebrew.includes( number ) ) {
				wrong.push( `${ reference } ${ number }` );
			}
		}
	} );
	assert.deepEqual( wrong, [] );
	assert.ok( count > 6600, `only ${ count } names have a number` );
} );

test( 'engNET2016eb names without a number have no Hebrew name', { skip }, () => {
	const missing = [];
	forEachNamedVerse( ( reference, names, inHebrew ) => {
		const isYahweh = ( number ) => /^H30(50|68|69)$/.test( number );
		const numbered = getNumbers( names );
		if (
			numbered.length < names.length &&
			numbered.filter( isYahweh ).length <
				inHebrew.filter( isYahweh ).length
		) {
			missing.push( reference );
		}
	} );
	// "He replied" is "the LORD said" in the Hebrew, and the other way round.
	assert.deepEqual( missing, [ 'I Kings 22:22' ] );
} );
