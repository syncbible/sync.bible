import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getBibleWords,
	getConnections,
	getNearMeetings,
	getNearness,
	getPassageLinks,
	getPassageRuns,
	getPassages,
	getRangeName,
	getRarity,
	groupWordLines,
	groupWordVerses,
	scoreVerses,
	widen,
} from './passages.js';

const near = ( actual, expected ) =>
	assert.ok(
		Math.abs( actual - expected ) < 1e-9,
		`${ actual } is not near ${ expected }`
	);

// A made-up Bible of two books, 0 to 99 and 100 to 199, where most verses
// share a common word, C, and a few have rarer ones.
const makeBible = ( words, families = {} ) => {
	const verses = Array.from( { length: 200 }, ( item, position ) => [
		'C',
		...( words[ position ] || [] ),
	] );
	const index = new Map();
	verses.forEach( ( inVerse, position ) =>
		inVerse.forEach( ( strongs ) => {
			if ( ! index.has( strongs ) ) {
				index.set( strongs, [] );
			}
			index.get( strongs ).push( position );
		} )
	);
	const members = new Map();
	Object.entries( families ).forEach( ( [ strongs, family ] ) => {
		if ( ! members.has( family ) ) {
			members.set( family, [] );
		}
		members.get( family ).push( strongs );
	} );
	return {
		verseCount: verses.length,
		wordsAt: ( position ) => verses[ position ],
		versesWith: ( strongs ) => index.get( strongs ) || [],
		getBook: ( position ) =>
			position < 100 ? { start: 0, end: 100 } : { start: 100, end: 200 },
		getFamily: ( strongs ) =>
			( members.get( families[ strongs ] ) || [] ).filter(
				( other ) => other !== strongs
			),
		getVerseCount: () => verses.length,
	};
};

test( 'rarer words count for more, and one in every verse for nothing', () => {
	assert.ok( getRarity( 1, 200 ) > getRarity( 10, 200 ) );
	assert.ok( getRarity( 10, 200 ) > 0 );
	assert.equal( getRarity( 200, 200 ), 0 );
} );

test( 'a word counts for less the further it is from the verse', () => {
	assert.equal( getNearness( 0 ), 1 );
	assert.equal( getNearness( 1 ), 1 / 2 );
	assert.equal( getNearness( 2 ), 1 / 3 );
} );

test( "a word's rarity is among the verses in its language", () => {
	const bible = {
		...makeBible( { 10: [ 'R' ], 50: [ 'R' ] } ),
		// As if the first book were in another language.
		getVerseCount: () => 100,
	};
	near( scoreVerses( 10, 0, bible )[ 50 ], getRarity( 2, 100 ) );
	assert.equal( scoreVerses( 10, 0, bible )[ 60 ], 0 );
} );

test( 'a verse sharing a rare word scores its rarity', () => {
	const bible = makeBible( { 10: [ 'R' ], 50: [ 'R' ] } );
	const scores = scoreVerses( 10, 0, bible );
	near( scores[ 50 ], getRarity( 2, 200 ) );
	// Not one without it.
	assert.equal( scores[ 60 ], 0 );
} );

test( 'a shared word in the context counts for less the further away it is', () => {
	const bible = makeBible( { 10: [ 'R' ], 50: [ 'R' ] } );
	const scores = scoreVerses( 10, 1, bible );
	// A verse away from 50.
	near( scores[ 49 ], getRarity( 2, 200 ) / 2 );
	near( scores[ 51 ], getRarity( 2, 200 ) / 2 );
	// Out of its context.
	assert.equal( scores[ 48 ], 0 );
	// And from the open verse.
	const fromNext = scoreVerses( 9, 1, bible );
	near( fromNext[ 50 ], getRarity( 2, 200 ) / 2 );
} );

test( 'each word counts once, where it counts most', () => {
	const bible = makeBible( { 10: [ 'R' ], 50: [ 'R' ], 51: [ 'R' ] } );
	const scores = scoreVerses( 10, 1, bible );
	near( scores[ 50 ], getRarity( 3, 200 ) );
} );

test( 'each word shared adds to the score', () => {
	const bible = makeBible( {
		10: [ 'R', 'S' ],
		50: [ 'R', 'S' ],
		60: [ 'R' ],
	} );
	const scores = scoreVerses( 10, 0, bible );
	near( scores[ 50 ], getRarity( 3, 200 ) + getRarity( 2, 200 ) );
	near( scores[ 60 ], getRarity( 3, 200 ) );
} );

test( 'a word from the same family counts half, as much as the commoner of the two', () => {
	const bible = makeBible(
		{ 10: [ 'G25' ], 50: [ 'G26' ] },
		{ G25: 'G25', G26: 'G25' }
	);
	near( scoreVerses( 10, 0, bible )[ 50 ], getRarity( 1, 200 ) / 2 );
	// A common word doesn't make a rare one in its family count for much:
	// W is in 20 verses, and N in one.
	const words = { 10: [ 'W' ], 50: [ 'N' ] };
	for ( let position = 60; position < 79; position++ ) {
		words[ position ] = [ 'W' ];
	}
	const common = makeBible( words, { W: 'W', N: 'W' } );
	near( scoreVerses( 10, 0, common )[ 50 ], getRarity( 20, 200 ) / 2 );
} );

test( "the context doesn't cross into another book", () => {
	const bible = makeBible( { 10: [ 'R' ], 100: [ 'R' ] } );
	const scores = scoreVerses( 10, 1, bible );
	assert.equal( scores[ 99 ], 0 );
	near( scores[ 101 ], getRarity( 2, 200 ) / 2 );
} );

test( "verses whose context overlaps the open verse's aren't scored", () => {
	const bible = makeBible( { 10: [ 'R' ], 14: [ 'R' ], 15: [ 'R' ] } );
	const scores = scoreVerses( 10, 2, bible );
	// 12 is in 10's context, and 14's context reaches 12.
	assert.equal( scores[ 12 ], 0 );
	assert.equal( scores[ 14 ], 0 );
	assert.ok( scores[ 15 ] > 0 );
} );

test( 'a passage is the strongest verse with its context, strongest first', () => {
	const scores = new Float64Array( 200 );
	scores[ 20 ] = 5;
	scores[ 21 ] = 6;
	scores[ 22 ] = 5;
	scores[ 40 ] = 3;
	scores[ 41 ] = 4.5;
	// By the books' edge.
	scores[ 99 ] = 4;
	scores[ 100 ] = 4;
	const bible = makeBible( {} );
	assert.deepEqual( getPassages( scores, 1, bible ), [
		// 20 and 22 share 21's context, so they're part of it.
		{ start: 20, end: 23, position: 21, strength: 6 },
		{ start: 40, end: 43, position: 41, strength: 4.5 },
		// Within its book.
		{ start: 98, end: 100, position: 99, strength: 4 },
		{ start: 100, end: 102, position: 100, strength: 4 },
	] );
} );

test( "verses whose context overlaps a stronger passage's aren't passages of their own", () => {
	const scores = new Float64Array( 200 );
	scores[ 20 ] = 6;
	scores[ 24 ] = 5;
	scores[ 25 ] = 4;
	const bible = makeBible( {} );
	// 24's context, 22 to 26, overlaps 20's, 18 to 22, but 25's doesn't.
	assert.deepEqual(
		getPassages( scores, 2, bible ).map( ( { position } ) => position ),
		[ 20, 25 ]
	);
} );

test( 'the points of connection are the shared words, where they are on each side', () => {
	const bible = makeBible(
		{ 10: [ 'R', 'G25' ], 11: [ 'S' ], 50: [ 'R', 'G26' ], 51: [ 'S' ] },
		{ G25: 'G25', G26: 'G25' }
	);
	const connections = getConnections( 10, 50, 1, bible );
	assert.deepEqual(
		connections.map( ( { strongs, sourceStrongs, from, to, isFamily } ) => [
			strongs,
			sourceStrongs,
			from,
			to,
			isFamily,
		] ),
		[
			[ 'R', 'R', 10, 50, false ],
			[ 'G26', 'G25', 10, 50, true ],
			[ 'S', 'S', 11, 51, false ],
		]
	);
	// They add up to the score.
	near(
		connections.reduce( ( sum, { weight } ) => sum + weight, 0 ),
		scoreVerses( 10, 1, bible )[ 50 ]
	);
} );

test( 'the Bible to score, from the index of where each word is', () => {
	const index = new Map( [
		[ 'G25', [ { position: 0 }, { position: 3 } ] ],
		[ 'G26', [ { position: 3 } ] ],
		[ 'G27', [ { position: 4 } ] ],
	] );
	const books = [
		{ start: 0, end: 3, isNew: false },
		{ start: 3, end: 5, isNew: true },
	];
	const families = {
		G25: { family: 'G25' },
		G26: { family: 'G25' },
		G27: { family: 'G25' },
	};
	const bible = getBibleWords( index, 5, books, families );
	assert.equal( bible.verseCount, 5 );
	assert.deepEqual( bible.wordsAt( 3 ), [ 'G25', 'G26' ] );
	assert.deepEqual( bible.wordsAt( 1 ), [] );
	assert.deepEqual( bible.versesWith( 'G25' ), [ 0, 3 ] );
	assert.deepEqual( bible.versesWith( 'G1' ), [] );
	assert.deepEqual( bible.getBook( 2 ), books[ 0 ] );
	assert.deepEqual( bible.getBook( 3 ), books[ 1 ] );
	assert.deepEqual( bible.getFamily( 'G26' ), [ 'G25', 'G27' ] );
	// Hebrew words are counted among the Old Testament's verses, and Greek
	// among the New's.
	assert.equal( bible.getVerseCount( 'H1' ), 3 );
	assert.equal( bible.getVerseCount( 'G25' ), 2 );
	// Without the families, there are none.
	assert.deepEqual(
		getBibleWords( index, 5, books, null ).getFamily( 'G26' ),
		[]
	);
} );

test( "a passage's name, from its first verse's", () => {
	const verse = ( chapter, number ) => ( {
		book: 'Psalms',
		chapter,
		verse: number,
	} );
	assert.equal(
		getRangeName( 'Psalm 3:6', verse( 3, 6 ), verse( 3, 6 ) ),
		'Psalm 3:6'
	);
	assert.equal(
		getRangeName( 'Psalm 3:4', verse( 3, 4 ), verse( 3, 8 ) ),
		'Psalm 3:4–8'
	);
	assert.equal(
		getRangeName( 'Psalm 3:7', verse( 3, 7 ), verse( 4, 2 ) ),
		'Psalm 3:7–4:2'
	);
} );

test( "verses within the context of others, in order, within each one's book", () => {
	const bible = makeBible( {} );
	assert.deepEqual(
		widen( [ 10, 30 ], 1, bible ),
		[ 9, 10, 11, 29, 30, 31 ]
	);
	// Once each where they overlap.
	assert.deepEqual( widen( [ 10, 12 ], 1, bible ), [ 9, 10, 11, 12, 13 ] );
	// Not into the next book, or before the first verse.
	assert.deepEqual( widen( [ 0, 99 ], 1, bible ), [ 0, 1, 98, 99 ] );
	// With no context, the verses themselves.
	assert.deepEqual( widen( [ 30, 10 ], 0, bible ), [ 10, 30 ] );
} );

test( 'neighbouring verses are one passage, within a book', () => {
	const bible = makeBible( {} );
	assert.deepEqual(
		getPassageRuns( [ 9, 10, 11, 20, 99, 100, 101 ], bible ),
		[
			{ start: 9, end: 12 },
			{ start: 20, end: 21 },
			{ start: 99, end: 100 },
			{ start: 100, end: 102 },
		]
	);
	assert.deepEqual( getPassageRuns( [], bible ), [] );
} );

test( 'open words meet where they are within the context of each other', () => {
	const bible = makeBible( {} );
	const lines = [
		{ strongs: 'A', position: 10 },
		{ strongs: 'B', position: 11 },
		{ strongs: 'A', position: 30 },
		{ strongs: 'B', position: 33 },
		{ strongs: 'A', position: 50 },
		{ strongs: 'B', position: 50 },
		// The same word near itself isn't a meeting.
		{ strongs: 'A', position: 70 },
		{ strongs: 'A', position: 71 },
		// Nor a word in the next book.
		{ strongs: 'A', position: 99 },
		{ strongs: 'B', position: 100 },
	];
	assert.deepEqual( getNearMeetings( lines, 1, bible ), [ 10, 11, 50 ] );
	assert.deepEqual(
		getNearMeetings( lines, 3, bible ),
		[ 10, 11, 30, 33, 50 ]
	);
	assert.deepEqual( getNearMeetings( lines, 0, bible ), [ 50 ] );
} );

test( "each open verse's passages, by the words rare enough to link them", () => {
	// S is in two verses, R in three and T in two.
	const bible = makeBible( {
		10: [ 'R', 'S' ],
		50: [ 'R', 'S' ],
		60: [ 'R' ],
		150: [ 'T' ],
		160: [ 'T' ],
	} );
	const [ first, second ] = getPassageLinks( [ 10, 150 ], 0, 2, bible );
	assert.equal( first.source, 10 );
	// 60 shares only R, which is in too many verses.
	assert.deepEqual(
		first.passages.map( ( { position } ) => position ),
		[ 50 ]
	);
	const [ passage ] = first.passages;
	assert.equal( passage.id, '10-50' );
	assert.equal( passage.share, 1 );
	// Nor is R one of the words that link 50.
	assert.deepEqual(
		passage.connections.map( ( { strongs } ) => strongs ),
		[ 'S' ]
	);
	assert.deepEqual(
		second.passages.map( ( { position, share } ) => [ position, share ] ),
		[ [ 160, 1 ] ]
	);
	// With R as well.
	const [ { passages } ] = getPassageLinks( [ 10 ], 0, 3, bible );
	assert.deepEqual(
		passages.map( ( { position } ) => position ),
		[ 50, 60 ]
	);
	assert.deepEqual(
		passages[ 0 ].connections.map( ( { strongs } ) => strongs ),
		[ 'S', 'R' ]
	);
	assert.ok( passages[ 1 ].share < 1 );
	// An open verse that shares nothing has no passages.
	assert.deepEqual(
		getPassageLinks( [ 30 ], 0, 3, bible )[ 0 ].passages,
		[]
	);
} );

test( "words of the same family add to a link, but don't make one", () => {
	const families = { V: 'V', N: 'V' };
	const bible = makeBible(
		{ 10: [ 'R', 'V' ], 50: [ 'R', 'N' ], 60: [ 'R' ], 70: [ 'N' ] },
		families
	);
	const [ { passages } ] = getPassageLinks( [ 10 ], 0, 5, bible );
	// 70 only has a word from V's family.
	assert.deepEqual(
		passages.map( ( { position } ) => position ),
		[ 50, 60 ]
	);
	assert.deepEqual(
		passages[ 0 ].connections.map( ( { strongs } ) => strongs ).sort(),
		[ 'N', 'R' ]
	);
	assert.ok( passages[ 1 ].share < 1 );
	// Only while they're rare enough too: N is in 12 verses.
	const words = { 10: [ 'R', 'V' ], 50: [ 'R', 'N' ] };
	for ( let position = 60; position < 71; position++ ) {
		words[ position ] = [ 'N' ];
	}
	const [ common ] = getPassageLinks(
		[ 10 ],
		0,
		5,
		makeBible( words, families )
	);
	assert.deepEqual(
		common.passages[ 0 ].connections.map( ( { strongs } ) => strongs ),
		[ 'R' ]
	);
} );

test( "an open word's lines to one passage are one line, to its middle", () => {
	const bible = makeBible( {} );
	const line = ( strongs, position ) => ( {
		id: `${ strongs }-${ position }`,
		strongs,
		position,
	} );
	assert.deepEqual(
		groupWordLines(
			[
				line( 'A', 10 ),
				line( 'A', 15 ),
				line( 'A', 30 ),
				line( 'A', 36 ),
				line( 'A', 98 ),
				line( 'A', 101 ),
				line( 'B', 10 ),
			],
			2,
			bible
		),
		[
			// Contexts that touch are one passage, with how many of its
			// verses have the word.
			{
				id: 'A-8',
				strongs: 'A',
				start: 8,
				end: 18,
				position: 12,
				count: 2,
			},
			// Those that don't are apart.
			{
				id: 'A-28',
				strongs: 'A',
				start: 28,
				end: 33,
				position: 30,
				count: 1,
			},
			{
				id: 'A-34',
				strongs: 'A',
				start: 34,
				end: 39,
				position: 36,
				count: 1,
			},
			// And so are those in different books.
			{
				id: 'A-96',
				strongs: 'A',
				start: 96,
				end: 100,
				position: 97,
				count: 1,
			},
			{
				id: 'A-100',
				strongs: 'A',
				start: 100,
				end: 104,
				position: 101,
				count: 1,
			},
			// Each word's are its own.
			{
				id: 'B-8',
				strongs: 'B',
				start: 8,
				end: 13,
				position: 10,
				count: 1,
			},
		]
	);
} );

test( 'with no context, each line is to its own verse', () => {
	const bible = makeBible( {} );
	assert.deepEqual(
		groupWordLines(
			[
				{ id: 'A-10', strongs: 'A', position: 10 },
				{ id: 'A-11', strongs: 'A', position: 11 },
			],
			0,
			bible
		),
		[
			{
				id: 'A-10',
				strongs: 'A',
				start: 10,
				end: 11,
				position: 10,
				count: 1,
			},
			{
				id: 'A-11',
				strongs: 'A',
				start: 11,
				end: 12,
				position: 11,
				count: 1,
			},
		]
	);
} );

test( "the open words' verses as passages, with every word in each", () => {
	const bible = makeBible( {} );
	const verse = ( position, words ) => ( { position, words } );
	const verses = [
		verse( 10, [ 'A' ] ),
		verse( 13, [ 'B', 'A' ] ),
		verse( 30, [ 'B' ] ),
		verse( 99, [ 'A' ] ),
		verse( 100, [ 'A' ] ),
	];
	assert.deepEqual( groupWordVerses( verses, 2, bible ), [
		// Whichever word put them there, by its middle verse.
		{ start: 8, end: 16, position: 11, words: [ 'A', 'B' ] },
		{ start: 28, end: 33, position: 30, words: [ 'B' ] },
		// Not across books.
		{ start: 97, end: 100, position: 98, words: [ 'A' ] },
		{ start: 100, end: 103, position: 101, words: [ 'A' ] },
	] );
	// With no context, each verse is its own.
	assert.deepEqual( groupWordVerses( verses.slice( 0, 2 ), 0, bible ), [
		{ start: 10, end: 11, position: 10, words: [ 'A' ] },
		{ start: 13, end: 14, position: 13, words: [ 'B', 'A' ] },
	] );
} );

test( "a verse that isn't in the list of verses has no context or passages", () => {
	// Such as Revelation 22:21, whose position is -1.
	const listed = makeBible( { 10: [ 'A' ], 50: [ 'A' ] } );
	const bible = {
		...listed,
		getBook: ( position ) =>
			position < 0 ? undefined : listed.getBook( position ),
	};
	assert.deepEqual( widen( [ -1, 10 ], 1, bible ), [ 9, 10, 11 ] );
	[ 0, 2 ].forEach( ( context ) => {
		const [ missing, found ] = getPassageLinks(
			[ -1, 10 ],
			context,
			60,
			bible
		);
		assert.deepEqual( missing, { source: -1, passages: [] } );
		assert.equal( found.passages[ 0 ].position, 50 );
	} );
} );
