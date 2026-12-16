import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getFanSectors, getVerseNodes, getWordVerses } from './verse-map.js';

test( 'getVerseNodes gives each word a node, in the order of the verse', () => {
	const jesusWept = [
		[ 'εδακρυσεν', 'G1145', 'V-AAI-3S' ],
		[ 'ο', 'G3588', 'T-NSM' ],
		[ 'ιησους', 'G2424', 'N-NSM' ],
	];
	assert.deepEqual( getVerseNodes( jesusWept ), [
		{ id: 'G1145', strongs: 'G1145', forms: [ 'εδακρυσεν' ], count: 1 },
		{ id: 'G3588', strongs: 'G3588', forms: [ 'ο' ], count: 1 },
		{ id: 'G2424', strongs: 'G2424', forms: [ 'ιησους' ], count: 1 },
	] );
} );

test( 'getVerseNodes counts a repeated word on one node, with each form once', () => {
	const verse = [
		[ 'עם', 'H5971', 'HNcmsa' ],
		[ 'ספר', 'H5612', 'HNcmsa' ],
		[ 'ו/עם', 'Hc/H5971', 'HC/Ncmsa' ],
		[ 'עם', 'H5971', 'HNcmsa' ],
	];
	assert.deepEqual( getVerseNodes( verse ), [
		{ id: 'H5971', strongs: 'H5971', forms: [ 'עם', 'ועם' ], count: 3 },
		{ id: 'H5612', strongs: 'H5612', forms: [ 'ספר' ], count: 1 },
	] );
} );

test( 'getVerseNodes finds the word after several prefixes', () => {
	const [ node ] = getVerseNodes( [
		[ 'ו/ה/פחות', 'Hc/Hd/H6346', 'HC/Td/Ncmpa' ],
	] );
	assert.equal( node.strongs, 'H6346' );
	assert.deepEqual( node.forms, [ 'והפחות' ] );
} );

test( "getVerseNodes keeps words that have no Strong's number, by their text", () => {
	const verse = [
		[ 'ב/ו', 'Hb', 'HR/Sp3ms' ],
		[ 'ב/י', 'Hb', 'HR/Sp1cs' ],
		[ 'ב/ו', 'Hb', 'HR/Sp3ms' ],
	];
	assert.deepEqual( getVerseNodes( verse ), [
		{ id: 'בו', strongs: null, forms: [ 'בו' ], count: 2 },
		{ id: 'בי', strongs: null, forms: [ 'בי' ], count: 1 },
	] );
} );

test( 'getVerseNodes gives a node for each number of a word with several', () => {
	const nodes = getVerseNodes( [ [ 'αβ', 'G1/G2', '' ] ] );
	assert.deepEqual(
		nodes.map( ( { id, count } ) => [ id, count ] ),
		[
			[ 'G1', 1 ],
			[ 'G2', 1 ],
		]
	);
} );

test( "getVerseNodes gives none for a verse that isn't in the text", () => {
	assert.deepEqual( getVerseNodes( [] ), [] );
	assert.deepEqual( getVerseNodes( undefined ), [] );
} );

// Like original.json, whose books aren't in Bible order either.
const text = {
	Exodus: [ [ null, [ [ 'אב/יו', 'H1', 'HNcmsc' ] ] ] ],
	Genesis: [
		[
			[
				[ 'ב/ראשית', 'Hb/H7225', 'HR/Ncfsa' ],
				[ 'ברא', 'H1254', 'HVqp3ms' ],
			],
			[],
			[ [ 'אב', 'H1', 'HNcmsa' ] ],
		],
		[
			[
				[ 'אב', 'H1', 'HNcmsa' ],
				[ 'ו/אב/י', 'Hc/H1', 'HC/Ncmsc' ],
				[ 'אבד', 'H10', 'HNcmsa' ],
			],
		],
	],
	Matthew: [ [ [ [ 'βιβλος', 'G1', 'N-NSF' ], [ 'x' ] ] ] ],
};

test( 'getWordVerses finds every verse with the word, in Bible order', () => {
	assert.deepEqual(
		getWordVerses( text, 'H1' ).map(
			( { book, chapter, verse } ) => `${ book }.${ chapter }.${ verse }`
		),
		[ 'Genesis.1.3', 'Genesis.2.1', 'Exodus.1.2' ]
	);
} );

test( 'getWordVerses lists a verse once, with how often the word is in it', () => {
	assert.deepEqual( getWordVerses( text, 'H1' )[ 1 ], {
		book: 'Genesis',
		chapter: 2,
		verse: 1,
		count: 2,
	} );
} );

test( "getWordVerses doesn't match longer numbers or the other language", () => {
	assert.equal( getWordVerses( text, 'H10' ).length, 1 );
	assert.deepEqual( getWordVerses( text, 'G1' ), [
		{ book: 'Matthew', chapter: 1, verse: 1, count: 1 },
	] );
} );

test( 'getWordVerses finds words with a prefix', () => {
	assert.equal( getWordVerses( text, 'H7225' ).length, 1 );
} );

test( 'getWordVerses is empty for a word that is never used', () => {
	assert.deepEqual( getWordVerses( text, 'H9999' ), [] );
} );

const isClose = ( actual, expected ) =>
	assert.ok(
		Math.abs( actual - expected ) < 1e-9,
		`${ actual } isn't ${ expected }`
	);

test( 'getFanSectors leaves a word on its own all the room around it', () => {
	const [ sector ] = getFanSectors( [ 1 ] );
	isClose( sector.before, Math.PI );
	isClose( sector.after, Math.PI );
} );

test( 'getFanSectors shares the room between neighbouring words', () => {
	const [ first, second ] = getFanSectors( [ 0, 0.4 ] );
	isClose( first.after, 0.2 );
	isClose( second.before, 0.2 );
	// The rest of the way around is shared too.
	isClose( first.before, Math.PI - 0.2 );
	isClose( second.after, Math.PI - 0.2 );
} );

test( 'getFanSectors finds the nearest words whatever order they are in', () => {
	const [ first, second, third ] = getFanSectors( [ 3, -1, 1 ] );
	isClose( first.before, 1 );
	isClose( third.after, 1 );
	isClose( third.before, 1 );
	isClose( second.after, 1 );
	isClose( first.after, second.before );
} );
