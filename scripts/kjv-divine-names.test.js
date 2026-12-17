import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const file = new URL( '../public/bibles/engKJV2006eb.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( file ) && 'engKJV2006eb.json is not checked out';
const books = skip ? {} : JSON.parse( readFileSync( file, 'utf8' ) ).books;

const getVerse = ( book, chapter, verse ) =>
	books[ book ][ chapter - 1 ][ verse - 1 ];

// Its module puts these names in <seg><divineName>, which an older converter
// left out, so Malachi 4:3 said "saith the of hosts".
test( 'engKJV2006eb has the divine names', { skip }, () => {
	const expected = [
		[ 'Genesis', 2, 4, 'LORD', 'dvnNm H3068' ],
		[ 'Genesis', 15, 2, 'GOD', 'dvnNm H3069' ],
		[ 'Exodus', 6, 3, 'JEHOVAH', 'dvnNm H3068' ],
		[ 'Exodus', 9, 29, 'LORD’s', 'dvnNm H3068' ],
		[ 'Exodus', 15, 2, 'LORD', 'dvnNm H3050' ],
		[ 'Psalms', 68, 4, 'Jah', 'dvnNm H3050' ],
		[ 'Malachi', 4, 3, 'LORD', 'dvnNm H3068' ],
		[ 'Matthew', 22, 44, 'LORD', 'dvnNm G3588' ],
	];
	for ( const [ book, chapter, verse, text, tag ] of expected ) {
		assert.equal(
			getVerse( book, chapter, verse ).find(
				( [ word ] ) => word === text
			)?.[ 1 ],
			tag,
			`${ book } ${ chapter }:${ verse } ${ text }`
		);
	}
} );

test( 'engKJV2006eb has every H3068', { skip }, () => {
	const count = Object.values( books )
		.flat( 3 )
		.filter( ( [ , tag ] ) => /\bH3068\b/.test( tag ?? '' ) ).length;
	assert.equal( count, 6518 );
} );
