import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getReferencePosition } from './cross-references.js';
import { getSharedWordLinks, indexWordVerses } from './shared-words.js';
import { getMeetings } from './word-map.js';

const verse = ( book, chapter, number ) => ( {
	book,
	chapter,
	verse: number,
} );
const at = ( book, chapter, number ) =>
	getReferencePosition( verse( book, chapter, number ) );

// A few verses as original.json has them: [ text, lemma, morphology ].
const text = {
	Genesis: [
		[
			[
				[ 'ב/ראשית', 'Hb/H7225', 'HR/Ncfsa' ],
				[ 'ברא', 'H1254', 'HVqp3ms' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
			],
			[ [ 'ו/ה/ארץ', 'Hc/Hd/H776', 'HC/Td/Ncbsa' ] ],
			// Two of Genesis 1:1's words, and God twice.
			[
				[ 'ברא', 'H1254', 'HVqp3ms' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
			],
		],
	],
	John: [
		[ [ [ 'λογος', 'G3056', 'N-NSM' ] ] ],
		[],
		[
			...Array( 15 ).fill( [] ),
			[
				[ 'ηγαπησεν', 'G25', 'V-AAI-3S' ],
				[ 'ο', 'G3588', 'T-NSM' ],
				[ 'θεος', 'G2316', 'N-NSM' ],
			],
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
			],
		],
	],
};
const index = indexWordVerses( text );

test( 'each word is indexed under the verses it is in, once each, in Bible order', () => {
	assert.deepEqual( index.get( 'H430' ), [
		{
			reference: verse( 'Genesis', 1, 1 ),
			position: at( 'Genesis', 1, 1 ),
		},
		{
			reference: verse( 'Genesis', 1, 3 ),
			position: at( 'Genesis', 1, 3 ),
		},
	] );
	// Under its prefixes.
	assert.equal( index.get( 'H776' ).length, 1 );
	assert.equal( index.get( 'Hb' ), undefined );
} );

test( "the verse's words come with how many verses each is in", () => {
	const { words } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ) ],
		text,
		index,
		250
	);
	assert.deepEqual( words, [
		{ strongs: 'H7225', count: 1, isShown: true },
		{ strongs: 'H1254', count: 2, isShown: true },
		{ strongs: 'H430', count: 2, isShown: true },
	] );
} );

test( 'words in more verses than the cutoff are left out', () => {
	const { words, arcs } = getSharedWordLinks(
		[ verse( 'John', 3, 16 ) ],
		text,
		index,
		1
	);
	assert.deepEqual(
		words.map( ( { strongs, isShown } ) => [ strongs, isShown ] ),
		[
			[ 'G25', false ],
			[ 'G3588', false ],
			[ 'G2316', false ],
		]
	);
	assert.deepEqual( arcs, [] );
} );

test( 'a verse is not linked to itself, and a word in no other verse links nowhere', () => {
	const { arcs, listed } = getSharedWordLinks(
		[ verse( 'John', 1, 1 ) ],
		text,
		index,
		250
	);
	assert.deepEqual( arcs, [] );
	assert.deepEqual( listed, [] );
} );

test( 'one arc for each word a verse shares, fanned apart', () => {
	const from = at( 'Genesis', 1, 1 );
	const to = at( 'Genesis', 1, 3 );
	const { arcs, listed } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ) ],
		text,
		index,
		250
	);
	assert.deepEqual( arcs, [
		{
			id: `H1254-${ from }-${ to }`,
			strongs: 'H1254',
			from,
			to,
			reference: verse( 'Genesis', 1, 3 ),
			fan: 0,
			fans: 2,
		},
		{
			id: `H430-${ from }-${ to }`,
			strongs: 'H430',
			from,
			to,
			reference: verse( 'Genesis', 1, 3 ),
			fan: 1,
			fans: 2,
		},
	] );
	assert.deepEqual( listed, [
		{
			reference: verse( 'Genesis', 1, 3 ),
			position: to,
			words: [ 'H1254', 'H430' ],
		},
	] );
} );

test( 'several open verses combine, and two of them sharing a word link once', () => {
	const john = at( 'John', 3, 16 );
	const firstJohn = at( 'I John', 4, 8 );
	const { words, arcs, listed } = getSharedWordLinks(
		[
			verse( 'John', 3, 16 ),
			verse( 'I John', 4, 8 ),
			verse( 'John', 1, 1 ),
		],
		text,
		index,
		250
	);
	// Each word once, in the order they first appear.
	assert.deepEqual(
		words.map( ( { strongs } ) => strongs ),
		[ 'G25', 'G3588', 'G2316', 'G3056' ]
	);
	assert.deepEqual(
		arcs.map( ( { id, fan, fans } ) => [ id, fan, fans ] ),
		[
			[ `G25-${ john }-${ firstJohn }`, 0, 3 ],
			[ `G3588-${ john }-${ firstJohn }`, 1, 3 ],
			[ `G2316-${ john }-${ firstJohn }`, 2, 3 ],
		]
	);
	// Both ends are listed, as each is linked to the other.
	assert.deepEqual(
		listed.map( ( { position, words: inVerse } ) => [ position, inVerse ] ),
		[
			[ john, [ 'G25', 'G3588', 'G2316' ] ],
			[ firstJohn, [ 'G25', 'G3588', 'G2316' ] ],
		]
	);
} );

test( "a verse that isn't in the text has no words", () => {
	assert.deepEqual(
		getSharedWordLinks( [ verse( 'Jude', 1, 99 ) ], text, index, 250 ),
		{ words: [], arcs: [], listed: [] }
	);
} );

test( 'a verse two open verses share a word with lists the word once', () => {
	const created = [ [ 'ברא', 'H1254', 'HVqp3ms' ] ];
	const three = { Genesis: [ [ created, created, created ] ] };
	const { arcs, listed } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ), verse( 'Genesis', 1, 2 ) ],
		three,
		indexWordVerses( three ),
		250
	);
	// 1:1 to 1:2, 1:1 to 1:3 and 1:2 to 1:3.
	assert.equal( arcs.length, 3 );
	listed.forEach( ( { words } ) => assert.deepEqual( words, [ 'H1254' ] ) );
} );

test( 'a verse that shares two different words gets a dot', () => {
	const { listed } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ) ],
		text,
		index,
		250
	);
	assert.deepEqual( getMeetings( listed ), [ at( 'Genesis', 1, 3 ) ] );
} );

test( 'a verse that shares one word, even with two open verses, gets no dot', () => {
	const created = [ [ 'ברא', 'H1254', 'HVqp3ms' ] ];
	const three = { Genesis: [ [ created, created, created ] ] };
	const { listed } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ), verse( 'Genesis', 1, 2 ) ],
		three,
		indexWordVerses( three ),
		250
	);
	assert.deepEqual( getMeetings( listed ), [] );
} );

test( 'a hidden word does not count towards a dot', () => {
	// Genesis 1:3 shares created and God with 1:1, each in two verses.
	const { listed } = getSharedWordLinks(
		[ verse( 'Genesis', 1, 1 ) ],
		text,
		index,
		1
	);
	assert.deepEqual( getMeetings( listed ), [] );
} );
