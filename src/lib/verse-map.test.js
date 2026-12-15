import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getVerseNodes } from './verse-map.js';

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
