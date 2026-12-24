import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	addVerse,
	findVerses,
	getLinks,
	getNews,
	getShared,
	getWords,
	MOST_VERSES,
	readMap,
	removeVerse,
} from './explore.js';

const file = new URL( '../../../public/bibles/original.json', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( file ) && 'public/bibles is not checked out';
const words = getWords(
	skip ? {} : JSON.parse( readFileSync( file ) ).books
);

const DAVID = 'I Samuel.17.34';
const AMOS = 'Amos.5.19';
const ISAIAH = 'Isaiah.11.7';
const DAN = 'Genesis.49.17';
const LION = 'H738';
const BEAR = 'H1677';
const FEED = 'H7462';

test( 'words that carry meaning can be followed', { skip }, () => {
	[ LION, BEAR, FEED, 'G5457', 'H7965' ].forEach( ( strongs ) =>
		assert.ok( words.canFollow( strongs ), strongs )
	);
} );

test( "very common words, joining words and words used once can't be", { skip }, () => {
	// Said; until and which in Greek; behold in Hebrew.
	[ 'H559', 'G2193', 'G3748', 'H2009' ].forEach( ( strongs ) =>
		assert.ok( ! words.canFollow( strongs ), strongs )
	);
	words.versesWith.forEach( ( verses, strongs ) => {
		assert.ok( verses.length > 1, strongs );
		assert.ok( verses.length <= MOST_VERSES, strongs );
	} );
} );

test( 'verses can share one word, two or three, the rarest first', { skip }, () => {
	assert.deepEqual( getShared( words, DAVID, ISAIAH ), [ BEAR, LION, FEED ] );
	assert.deepEqual( getShared( words, DAVID, AMOS ), [ BEAR, LION ] );
	assert.deepEqual( getShared( words, AMOS, DAN ).length, 2 );
	assert.deepEqual( getShared( words, DAVID, DAN ), [] );
} );

test( "a verse that isn't in the text shares nothing", { skip }, () => {
	assert.deepEqual( getShared( words, DAVID, 'Genesis.99.1' ), [] );
} );

test( 'a word leads to every other verse it is in, most shared first', { skip }, () => {
	const found = findVerses( words, BEAR, DAVID );
	assert.equal( found.length, words.versesWith.get( BEAR ).length - 1 );
	assert.ok( found.every( ( { id } ) => id !== DAVID ) );
	assert.equal( found[ 0 ].id, ISAIAH );
	assert.equal( found[ 0 ].words.length, 3 );
	assert.ok( found.every( ( item ) => item.words.includes( BEAR ) ) );
} );

test( 'verses from the same chapter come last', { skip }, () => {
	const ids = findVerses( words, BEAR, DAVID ).map( ( { id } ) => id );
	assert.deepEqual( ids.slice( -2 ).sort(), [
		'I Samuel.17.36',
		'I Samuel.17.37',
	] );
} );

test( 'a word can be followed from nowhere, in Bible order', { skip }, () => {
	const found = findVerses( words, BEAR, null );
	assert.deepEqual(
		found.map( ( { id } ) => id ),
		words.versesWith.get( BEAR )
	);
	assert.deepEqual( found[ 0 ].words, [ BEAR ] );
} );

test( 'every pair of verses that share a word is linked', { skip }, () => {
	assert.deepEqual( getLinks( words, [ DAVID, ISAIAH, AMOS, DAN ] ), [
		{ from: DAVID, to: ISAIAH, words: [ BEAR, LION, FEED ] },
		{ from: DAVID, to: AMOS, words: [ BEAR, LION ] },
		{ from: ISAIAH, to: AMOS, words: [ BEAR, LION ] },
		{ from: AMOS, to: DAN, words: getShared( words, AMOS, DAN ) },
	] );
} );

test( 'adding a verse shows it, and adds it only once', { skip }, () => {
	const one = addVerse( { verses: [], active: null }, DAVID );
	assert.deepEqual( one, { verses: [ DAVID ], active: DAVID } );
	const two = addVerse( one, AMOS );
	assert.deepEqual( two, { verses: [ DAVID, AMOS ], active: AMOS } );
	assert.deepEqual( addVerse( two, DAVID ), {
		verses: [ DAVID, AMOS ],
		active: DAVID,
	} );
} );

test( 'removing the shown verse shows the one before it', { skip }, () => {
	const map = { verses: [ DAVID, AMOS, DAN ], active: AMOS };
	assert.deepEqual( removeVerse( map, AMOS ), {
		verses: [ DAVID, DAN ],
		active: DAVID,
	} );
	assert.deepEqual( removeVerse( map, DAN ), {
		verses: [ DAVID, AMOS ],
		active: AMOS,
	} );
	assert.deepEqual(
		removeVerse( { verses: [ DAVID ], active: DAVID }, DAVID ),
		{ verses: [], active: null }
	);
} );

test( 'a new verse tells of the other verses it is linked to', { skip }, () => {
	const links = getLinks( words, [ DAVID, ISAIAH, AMOS ] );
	assert.deepEqual( getNews( links, AMOS, DAVID ), {
		others: [ { id: ISAIAH, words: [ BEAR, LION ] } ],
		loop: 0,
	} );
} );

test( 'a verse that joins the ends of a path closes a loop', { skip }, () => {
	const link = ( from, to ) => ( { from, to, words: [ LION ] } );
	const path = [ link( 'a', 'b' ), link( 'b', 'c' ) ];
	assert.equal( getNews( [ ...path, link( 'c', 'd' ) ], 'd', 'c' ).loop, 0 );
	assert.equal(
		getNews( [ ...path, link( 'c', 'd' ), link( 'a', 'd' ) ], 'd', 'c' )
			.loop,
		4
	);
	// Verses that were in separate parts of the map don't make one.
	assert.equal(
		getNews( [ ...path, link( 'c', 'd' ), link( 'x', 'd' ) ], 'd', 'c' )
			.loop,
		0
	);
} );

test( 'a saved map is read back, without what is not a verse', { skip }, () => {
	const map = { verses: [ DAVID, AMOS ], active: AMOS };
	assert.deepEqual( readMap( JSON.stringify( map ) ), map );
	assert.deepEqual(
		readMap(
			JSON.stringify( {
				verses: [ DAVID, DAVID, 'Genesis.99.1', 7, null ],
				active: 'Genesis.99.1',
			} )
		),
		{ verses: [ DAVID ], active: DAVID }
	);
	[ null, '', '{', 'null', '[]', '{"verses":3}' ].forEach( ( saved ) =>
		assert.deepEqual( readMap( saved ), { verses: [], active: null } )
	);
} );
