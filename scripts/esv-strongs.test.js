import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const file = new URL( '../public/bibles/ESV.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( file ) && 'ESV.json is not checked out';
const books = skip ? {} : JSON.parse( readFileSync( file, 'utf8' ) ).books;

const getTag = ( book, chapter, verse, text, occurrence = 0 ) =>
	books[ book ][ chapter - 1 ][ verse - 1 ].filter(
		( [ word ] ) => word === text
	)[ occurrence ]?.[ 1 ];

test( "every ESV tag is made of whole Strong's numbers", { skip }, () => {
	const malformed = [];
	for ( const [ book, chapters ] of Object.entries( books ) ) {
		chapters.forEach( ( verses, chapter ) =>
			verses.forEach( ( words, verse ) =>
				words.forEach( ( [ text, tag ] ) => {
					const isWhole = ( tag ?? '' )
						.split( ' ' )
						.every( ( part ) =>
							/^([GH][1-9]\d*|dvnNm|added|)$/.test( part )
						);
					if ( ! isWhole ) {
						malformed.push(
							`${ book } ${ chapter + 1 }:${ verse + 1 } ` +
								`${ text } ${ tag }`
						);
					}
				} )
			)
		);
	}
	assert.deepEqual( malformed, [] );
} );

test( 'ESV words have the numbers of the Hebrew and Greek', { skip }, () => {
	const expected = [
		[ 'Exodus', 3, 14, 'I am who I am', 'dvnNm H1961 H1961' ],
		[ 'Exodus', 3, 14, 'I am', 'dvnNm H1961' ],
		[ 'Numbers', 1, 28, 'clans', 'H4940' ],
		[ 'Numbers', 1, 28, 'number', 'H4557' ],
		[ 'Numbers', 1, 28, 'twenty', 'H6242' ],
		[ 'Numbers', 1, 29, 'tribe', 'H4294' ],
		[ 'Job', 41, 13, 'Who', 'H4310' ],
		[ 'Psalms', 9, 16, 'Higgaion. Selah', 'H1902 H5542' ],
		[ 'Psalms', 14, 4, 'call', 'H7121' ],
		[ 'Psalms', 32, 6, 'Therefore', 'H5921 H2063' ],
		[ 'Ezekiel', 21, 17, 'also', 'H1571' ],
		[ 'Ezekiel', 41, 7, 'so', 'H3651' ],
		[ 'Luke', 15, 1, 'drawing near', 'G1448' ],
		[ 'John', 8, 44, 'stand', 'G2476' ],
	];
	for ( const [ book, chapter, verse, text, tag ] of expected ) {
		assert.equal(
			getTag( book, chapter, verse, text ),
			tag,
			`${ book } ${ chapter }:${ verse } ${ text }`
		);
	}
	// The second "what" in "what to say and what to speak".
	assert.equal( getTag( 'John', 12, 49, 'what', 1 ), 'G5101' );
} );
