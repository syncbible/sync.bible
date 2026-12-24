import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { getStrongsColor } from '../../components/strongs-color.js';
import { getReferencePosition } from '../../lib/cross-references.js';
import { getWordVerses } from './verse-map.js';
import {
	getLinkName,
	getNextWord,
	getWordColor,
	getWordLines,
	placeWords,
} from './word-map.js';

const readData = ( name ) =>
	JSON.parse(
		readFileSync(
			new URL( `../../../public/data/${ name }.json`, import.meta.url )
		)
	);
const families = readData( 'strongsObjectWithFamilies' );

const verse = ( book, chapter, number ) => ( {
	book,
	chapter,
	verse: number,
} );

// A few verses as original.json has them: [ text, lemma, morphology ].
const text = {
	// Out of Bible order, to show the verses come back in order.
	John: [
		[],
		[],
		[
			...Array( 15 ).fill( [] ),
			[
				[ 'ηγαπησεν', 'G25', 'V-AAI-3S' ],
				[ 'ο', 'G3588', 'T-NSM' ],
				[ 'θεος', 'G2316', 'N-NSM' ],
				[ 'τον', 'G3588', 'T-ASM' ],
				[ 'θεον', 'G2316', 'N-ASM' ],
			],
		],
	],
	Genesis: [
		[
			[
				[ 'ב/ראשית', 'Hb/H7225', 'HR/Ncfsa' ],
				[ 'ברא', 'H1254', 'HVqp3ms' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
			],
			[ [ 'ו/ה/ארץ', 'Hc/Hd/H776', 'HC/Td/Ncbsa' ] ],
		],
	],
	'I John': [
		[],
		[],
		[],
		[
			...Array( 7 ).fill( [] ),
			[
				[ 'αγαπων', 'G25', 'V-PAP-NSM' ],
				[ 'ο', 'G3588', 'T-NSM' ],
				[ 'θεος', 'G2316', 'N-NSM' ],
				[ 'αγαπη', 'G26', 'N-NSF' ],
			],
		],
	],
};

test( "a word's verses are found in Bible order, with how often it's there", () => {
	assert.deepEqual( getWordVerses( text, 'G2316' ), [
		{ ...verse( 'John', 3, 16 ), count: 2 },
		{ ...verse( 'I John', 4, 8 ), count: 1 },
	] );
} );

test( 'a Hebrew word is found under its prefixes', () => {
	assert.deepEqual( getWordVerses( text, 'H7225' ), [
		{ ...verse( 'Genesis', 1, 1 ), count: 1 },
	] );
	assert.deepEqual( getWordVerses( text, 'H776' ), [
		{ ...verse( 'Genesis', 1, 2 ), count: 1 },
	] );
} );

test( "a word that isn't there has no verses", () => {
	assert.deepEqual( getWordVerses( text, 'G9999' ), [] );
	// Part of a number isn't the number.
	assert.deepEqual( getWordVerses( text, 'G2' ), [] );
} );

test( 'several words give each verse once, and a line for each word in it', () => {
	const john = getReferencePosition( verse( 'John', 3, 16 ) );
	const firstJohn = getReferencePosition( verse( 'I John', 4, 8 ) );
	const { verses, lines } = getWordLines( [ 'G25', 'G26' ], text );
	assert.deepEqual( verses, [
		{
			reference: verse( 'John', 3, 16 ),
			position: john,
			words: [ 'G25' ],
		},
		{
			reference: verse( 'I John', 4, 8 ),
			position: firstJohn,
			words: [ 'G25', 'G26' ],
		},
	] );
	assert.deepEqual( lines, [
		{ id: `G25-${ john }`, strongs: 'G25', position: john },
		{ id: `G25-${ firstJohn }`, strongs: 'G25', position: firstJohn },
		{ id: `G26-${ firstJohn }`, strongs: 'G26', position: firstJohn },
	] );
} );

test( 'no words give nothing to draw', () => {
	assert.deepEqual( getWordLines( [], text ), { verses: [], lines: [] } );
} );

test( "a word's colour is the main app's, by number or by family", () => {
	assert.equal(
		getWordColor( 'G26', 'same', families ),
		getStrongsColor( 26 )
	);
	// Agape is in the family of G25, agapao.
	assert.equal(
		getWordColor( 'G26', 'family', families ),
		getStrongsColor( 25 )
	);
	// Without the families, it's by number.
	assert.equal(
		getWordColor( 'G26', 'family', null ),
		getStrongsColor( 26 )
	);
} );

test( 'one word goes in the middle', () => {
	assert.deepEqual( placeWords( 1, { x: 100, y: 50 }, 40 ), [
		{ x: 100, y: 50 },
	] );
} );

test( 'several words go around the middle, the same distance apart', () => {
	const places = placeWords( 3, { x: 100, y: 50 }, 40 );
	assert.equal( places.length, 3 );
	const distance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y );
	const fromMiddle = places.map( ( place ) =>
		distance( place, { x: 100, y: 50 } )
	);
	fromMiddle.forEach( ( length ) => assert.ok( length > 0 ) );
	fromMiddle.forEach( ( length ) =>
		assert.ok( Math.abs( length - fromMiddle[ 0 ] ) < 1e-9 )
	);
	const apart = places.map( ( place, index ) =>
		distance( place, places[ ( index + 1 ) % 3 ] )
	);
	// At least the spacing apart.
	apart.forEach( ( length ) => assert.ok( length >= 40 - 1e-9 ) );
	apart.forEach( ( length ) =>
		assert.ok( Math.abs( length - apart[ 0 ] ) < 1e-9 )
	);
} );

test( 'no words have no places', () => {
	assert.deepEqual( placeWords( 0, { x: 0, y: 0 }, 40 ), [] );
} );

test( 'a link made by a word is named by its verse, then the word', () => {
	const dictionary = {
		H8414: { lemma: 'תֹּהוּ' },
		H922: { lemma: 'בֹּהוּ' },
	};
	const usualEnglish = { H8414: 'formless' };
	assert.equal(
		getLinkName( 'Isaiah 34:11', 'H8414', dictionary, usualEnglish ),
		'Isaiah 34:11 · תֹּהוּ formless H8414'
	);
	// Without its usual English, or without it in the dictionary.
	assert.equal(
		getLinkName( 'Isaiah 34:11', 'H922', dictionary, usualEnglish ),
		'Isaiah 34:11 · בֹּהוּ H922'
	);
	assert.equal(
		getLinkName( 'John 3:16', 'G9999', dictionary, usualEnglish ),
		'John 3:16 · G9999'
	);
} );

test( "a verse that isn't in the list of verses is left out", () => {
	// The list ends at Revelation 22:20, so the last verse has no place.
	const grace = [ [ 'χαρις', 'G5485', 'N-NSF' ] ];
	const { verses, lines } = getWordLines( [ 'G5485' ], {
		'Revelation of John': [
			...Array( 21 ).fill( [] ),
			[ ...Array( 19 ).fill( [] ), grace, grace ],
		],
	} );
	assert.deepEqual(
		verses.map( ( { reference } ) => reference ),
		[ verse( 'Revelation of John', 22, 20 ) ]
	);
	assert.equal( lines.length, 1 );
} );

test( "a link's strongest word that isn't open is the next to add", () => {
	const words = [ 'G25', 'G26', 'G3439' ];
	assert.equal( getNextWord( words, [ 'John.3.16' ] ), 'G25' );
	assert.equal( getNextWord( words, [ 'G25', 'John.3.16' ] ), 'G26' );
	assert.equal( getNextWord( words, words ), undefined );
} );
