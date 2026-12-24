import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getVerseMap,
	getVerseNodes,
	getWordVerses,
	getMoreLimit,
	groupVerseMap,
	MOST_ADDED,
} from './verse-map.js';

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

// Four verses: A and B share H1 and H2, C has H1, and D has H9 alone.
const mapText = {
	Genesis: [
		[
			[
				[ 'אב', 'H1' ],
				[ 'אבד', 'H2' ],
			],
			[
				[ 'אב', 'H1' ],
				[ 'אב', 'H1' ],
				[ 'אבד', 'H2' ],
				[ 'גד', 'H3' ],
				[ 'ב/ו', 'Hb' ],
			],
			[
				[ 'אב', 'H1' ],
				[ 'ב/ו', 'Hb' ],
			],
			[ [ 'דג', 'H9' ] ],
		],
	],
};
const A = 'Genesis.1.1';
const B = 'Genesis.1.2';
const C = 'Genesis.1.3';

const getMap = ( opened, limit = 40, context = 0, isRare = undefined ) =>
	getVerseMap( {
		opened: opened.map( ( id ) => ( { id, limit } ) ),
		getVerse: ( { book, chapter, verse } ) =>
			mapText[ book ][ chapter - 1 ][ verse - 1 ],
		getVerses: ( strongs ) => getWordVerses( mapText, strongs ),
		isRare,
		// The verses either side, in the one chapter.
		getNearby: ( { book, chapter, verse } ) =>
			[ -1, 1, -2, 2 ]
				.filter( ( step ) => Math.abs( step ) <= context )
				.map( ( step ) => ( {
					reference: { book, chapter, verse: verse + step },
					distance: Math.abs( step ),
				} ) )
				.filter(
					( { reference } ) =>
						reference.verse >= 1 &&
						reference.verse <= mapText[ book ][ chapter - 1 ].length
				),
	} );
const D = 'Genesis.1.4';
const distanceOf = ( { edges }, word, verse ) =>
	edges.find( ( edge ) => edge.word === word && edge.verse === verse )
		?.distance;
const ids = ( { nodes } ) => nodes.map( ( { id } ) => id ).sort();
const lines = ( { edges } ) =>
	edges.map( ( { word, verse } ) => `${ word } ${ verse }` ).sort();

test( 'getVerseMap starts with the verse joined to each of its words', () => {
	const map = getMap( [ A ] );
	assert.deepEqual( ids( map ), [ A, 'H1', 'H2' ] );
	assert.deepEqual( lines( map ), [ `H1 ${ A }`, `H2 ${ A }` ] );
} );

test( 'getVerseMap has one node for a verse used by two open words', () => {
	const map = getMap( [ A, 'H1', 'H2' ] );
	assert.deepEqual( ids( map ), [ A, B, C, 'H1', 'H2' ] );
	assert.deepEqual( lines( map ), [
		`H1 ${ A }`,
		`H1 ${ B }`,
		`H1 ${ C }`,
		`H2 ${ A }`,
		`H2 ${ B }`,
	] );
} );

test( 'getVerseMap has one node for a word in two open verses', () => {
	const map = getMap( [ A, 'H1', B, C ] );
	// H2 is in both A and B, and the word with no number in both B and C.
	assert.deepEqual( ids( map ), [ A, B, C, 'H1', 'H2', 'H3', 'בו' ].sort() );
	assert.deepEqual(
		lines( map ),
		[
			`H1 ${ A }`,
			`H1 ${ B }`,
			`H1 ${ C }`,
			`H2 ${ A }`,
			`H2 ${ B }`,
			`H3 ${ B }`,
			`בו ${ B }`,
			`בו ${ C }`,
		].sort()
	);
} );

test( 'getVerseMap draws a line once when both of its ends are open', () => {
	const all = lines( getMap( [ A, 'H1', 'H2', B, C, 'H3' ] ) );
	assert.equal( new Set( all ).size, all.length );
} );

test( 'getVerseMap says on the line how often the word is in the verse', () => {
	const { edges } = getMap( [ A, 'H1' ] );
	assert.equal( edges.find( ( { verse } ) => verse === B ).count, 2 );
} );

test( "getVerseMap joins a word to a verse that's past its limit but already shown", () => {
	// H1's first other verse is B, so C is only there because it's open.
	const map = getMap( [ A, 'H1', C ], 1 );
	assert.ok( lines( map ).includes( `H1 ${ C }` ) );
	assert.equal( map.nodes.find( ( { id } ) => id === 'H1' ).left, 0 );
} );

test( "getVerseMap counts an open word's verses that aren't shown", () => {
	const map = getMap( [ A, 'H1' ], 1 );
	assert.deepEqual( ids( map ), [ A, B, 'H1', 'H2' ] );
	assert.equal( map.nodes.find( ( { id } ) => id === 'H1' ).left, 1 );
} );

test( 'getVerseMap keeps everything open, whether or not anything joins it', () => {
	const map = getMap( [ A, 'H9' ] );
	assert.deepEqual( ids( map ), [ A, 'Genesis.1.4', 'H1', 'H2', 'H9' ] );
} );

test( 'getVerseMap treats the verse it started from like any other', () => {
	// With A closed, H1 is still open, and A is one of its verses.
	const map = getMap( [ 'H1' ] );
	assert.deepEqual( ids( map ), [ A, B, C, 'H1' ] );
	assert.equal( map.nodes.find( ( { id } ) => id === A ).isOpen, false );
} );

test( 'getVerseMap is empty when nothing is open', () => {
	assert.deepEqual( getMap( [] ), { nodes: [], edges: [] } );
} );

test( 'getVerseMap keeps an open word when the verse it came from closes', () => {
	// H3 is only in B, which is still there for H1.
	const map = getMap( [ A, 'H1', 'H3' ] );
	assert.deepEqual( map.nodes.find( ( { id } ) => id === 'H3' ).forms, [
		'גד',
	] );
	assert.ok( lines( map ).includes( `H3 ${ B }` ) );
} );

test( "getMoreLimit is for all of a word's verses", () => {
	assert.equal( getMoreLimit( { limit: 40, left: 108, total: 148 } ), 148 );
	assert.equal(
		getMoreLimit( { limit: 40, left: MOST_ADDED, total: 40 + MOST_ADDED } ),
		40 + MOST_ADDED
	);
} );

test( 'getMoreLimit is still for all when some are there for another reason', () => {
	// 10 that are past the limit are on the map already, so aren't left.
	assert.equal( getMoreLimit( { limit: 40, left: 98, total: 148 } ), 148 );
} );

test( 'getMoreLimit adds some at a time when there are too many', () => {
	assert.equal(
		getMoreLimit( { limit: 40, left: 5479, total: 5519 } ),
		40 + MOST_ADDED
	);
} );

test( 'getVerseMap joins an open verse to the words in its context too, by how far away they are', () => {
	// D has H9, and C, before it, has H1 and the word with no number.
	const map = getMap( [ D ], 40, 1 );
	assert.deepEqual( ids( map ), [ D, 'H1', 'H9', 'בו' ].sort() );
	assert.equal( distanceOf( map, 'H9', D ), 0 );
	assert.equal( distanceOf( map, 'H1', D ), 1 );
	// Without context, only its own.
	assert.deepEqual( ids( getMap( [ D ] ) ), [ D, 'H9' ] );
} );

test( "getVerseMap joins an open word to verses on the map in the context of where it's used", () => {
	// H9 is only in D, which is after C.
	const map = getMap( [ 'H9', C ], 40, 1 );
	assert.equal( distanceOf( map, 'H9', D ), 0 );
	assert.equal( distanceOf( map, 'H9', C ), 1 );
	// Not to verses that aren't on the map: B is two before D.
	assert.equal(
		distanceOf( getMap( [ 'H9', C ], 40, 2 ), 'H9', B ),
		undefined
	);
	assert.equal( distanceOf( getMap( [ 'H9', C ] ), 'H9', C ), undefined );
} );

test( 'getVerseMap keeps the nearest when a word is in a verse and its context', () => {
	const map = getMap( [ B, 'H1' ], 40, 1 );
	assert.equal( distanceOf( map, 'H1', B ), 0 );
	assert.equal( distanceOf( map, 'H1', A ), 0 );
	// Once each.
	const all = lines( map );
	assert.equal( new Set( all ).size, all.length );
} );

test( 'getVerseMap counts only the verses a word is in as shown', () => {
	// D is on the map for H9 nearby, but H9 still has none of its own verses
	// left.
	const map = getMap( [ 'H9', C ], 40, 1 );
	assert.equal( map.nodes.find( ( { id } ) => id === 'H9' ).left, 0 );
	assert.equal( map.nodes.find( ( { id } ) => id === C ).isOpen, true );
} );

// A made-up Bible of two books of one chapter, A from 0 to 99 and B from 100 to
// 199.
const twoBooks = {
	getBook: ( position ) =>
		position < 100 ? { start: 0, end: 100 } : { start: 100, end: 200 },
	getReference: ( position ) => ( {
		book: position < 100 ? 'A' : 'B',
		chapter: 1,
		verse: ( position % 100 ) + 1,
	} ),
	getPosition: ( { book, verse } ) => ( book === 'A' ? 0 : 100 ) + verse - 1,
};
const at = ( position ) => twoBooks.getReference( position );
const idAt = ( position ) => {
	const { book, chapter, verse } = at( position );
	return `${ book }.${ chapter }.${ verse }`;
};
const verseAt = ( position, isOpen = false ) => ( {
	id: idAt( position ),
	reference: at( position ),
	isOpen,
} );
const word = { id: 'W', strongs: 'W', forms: [ 'w' ], isOpen: true, left: 0 };
const edge = ( position, count, distance = 0 ) => ( {
	word: 'W',
	verse: idAt( position ),
	count,
	distance,
} );

test( "groupVerseMap makes each passage's verses one node, named by the passage", () => {
	const map = {
		nodes: [
			word,
			verseAt( 10 ),
			verseAt( 13 ),
			verseAt( 80 ),
			verseAt( 98 ),
			verseAt( 101 ),
		],
		edges: [
			edge( 10, 2 ),
			edge( 13, 1 ),
			edge( 80, 1, 2 ),
			edge( 98, 1 ),
			edge( 101, 1 ),
		],
	};
	assert.deepEqual( groupVerseMap( map, 2, twoBooks ), {
		nodes: [
			word,
			// By its middle verse, which opens it.
			{
				id: idAt( 11 ),
				reference: at( 11 ),
				isOpen: false,
				range: { first: at( 8 ), last: at( 15 ) },
			},
			// A verse on its own is its passage, with its context.
			{
				id: idAt( 80 ),
				reference: at( 80 ),
				isOpen: false,
				range: { first: at( 78 ), last: at( 82 ) },
			},
			// Passages end with their book.
			{
				id: idAt( 97 ),
				reference: at( 97 ),
				isOpen: false,
				range: { first: at( 96 ), last: at( 99 ) },
			},
			{
				id: idAt( 101 ),
				reference: at( 101 ),
				isOpen: false,
				range: { first: at( 100 ), last: at( 103 ) },
			},
		],
		edges: [
			// One line to the passage, counting the word in each verse.
			{ word: 'W', verse: idAt( 11 ), count: 3, distance: 0 },
			{ word: 'W', verse: idAt( 80 ), count: 1, distance: 2 },
			{ word: 'W', verse: idAt( 97 ), count: 1, distance: 0 },
			{ word: 'W', verse: idAt( 101 ), count: 1, distance: 0 },
		],
	} );
} );

test( "groupVerseMap puts verses in an open verse's passage with it, but keeps open verses apart", () => {
	const map = {
		nodes: [
			word,
			verseAt( 50, true ),
			verseAt( 53, true ),
			verseAt( 51 ),
			verseAt( 56 ),
		],
		edges: [
			edge( 50, 1, 1 ),
			edge( 53, 1, 2 ),
			edge( 51, 1 ),
			edge( 56, 2 ),
		],
	};
	assert.deepEqual( groupVerseMap( map, 2, twoBooks ), {
		nodes: [
			word,
			// Still itself and open, named by its passage.
			{
				id: idAt( 50 ),
				reference: at( 50 ),
				isOpen: true,
				range: { first: at( 48 ), last: at( 53 ) },
			},
			{
				id: idAt( 53 ),
				reference: at( 53 ),
				isOpen: true,
				range: { first: at( 51 ), last: at( 58 ) },
			},
		],
		edges: [
			// The nearest, and only the verses the word is in counted.
			{ word: 'W', verse: idAt( 50 ), count: 1, distance: 0 },
			{ word: 'W', verse: idAt( 53 ), count: 2, distance: 0 },
		],
	} );
} );

test( 'groupVerseMap leaves the map alone with no context', () => {
	const map = {
		nodes: [ word, verseAt( 10 ), verseAt( 11 ) ],
		edges: [ edge( 10, 1 ), edge( 11, 1 ) ],
	};
	assert.deepEqual( groupVerseMap( map, 0, twoBooks ), map );
} );

test( "groupVerseMap leaves a verse that isn't in the list of verses on its own", () => {
	const bible = {
		...twoBooks,
		getBook: ( position ) =>
			position < 0 ? undefined : twoBooks.getBook( position ),
		getPosition: ( reference ) =>
			reference.book === 'C' ? -1 : twoBooks.getPosition( reference ),
	};
	const missing = ( verse, isOpen ) => ( {
		id: `C.1.${ verse }`,
		reference: { book: 'C', chapter: 1, verse },
		isOpen,
	} );
	const edgeTo = ( { id } ) => ( {
		word: 'W',
		verse: id,
		count: 1,
		distance: 0,
	} );
	const open = missing( 1, true );
	const closed = missing( 2, false );
	const { nodes, edges } = groupVerseMap(
		{
			nodes: [ word, open, closed, verseAt( 0 ) ],
			edges: [ edgeTo( open ), edgeTo( closed ), edge( 0, 1 ) ],
		},
		2,
		bible
	);
	assert.deepEqual( nodes.slice( 0, 3 ), [ word, open, closed ] );
	assert.deepEqual( nodes[ 3 ].range, { first: at( 0 ), last: at( 2 ) } );
	assert.deepEqual( edges, [
		edgeTo( open ),
		edgeTo( closed ),
		{ ...edge( 0, 1 ), verse: nodes[ 3 ].id },
	] );
} );

test( "getVerseMap leaves out an open verse's words that aren't rare enough", () => {
	const isRare = ( strongs ) => strongs !== 'H1';
	// A has H1 and H2.
	const map = getMap( [ A ], 40, 0, isRare );
	assert.deepEqual( ids( map ), [ A, 'H2' ] );
	assert.deepEqual( lines( map ), [ `H2 ${ A }` ] );
	// The same for the words near it: C, before D, has H1.
	assert.ok( ! ids( getMap( [ D ], 40, 1, isRare ) ).includes( 'H1' ) );
	// But not one that's open, which is joined to all its verses.
	const open = getMap( [ A, 'H1' ], 40, 0, isRare );
	assert.deepEqual( ids( open ), [ A, B, C, 'H1', 'H2' ] );
	assert.ok( lines( open ).includes( `H1 ${ A }` ) );
} );

test( "getVerseMap joins an open word's verses to the other words on the map", () => {
	// B is there for H3, and has H1 and H2, which are there for A.
	const map = getMap( [ A, 'H3' ] );
	assert.deepEqual( ids( map ), [ A, B, 'H1', 'H2', 'H3' ] );
	assert.deepEqual( lines( map ), [
		`H1 ${ A }`,
		`H1 ${ B }`,
		`H2 ${ A }`,
		`H2 ${ B }`,
		`H3 ${ B }`,
	] );
	// It's in B twice.
	assert.equal(
		map.edges.find( ( { word, verse } ) => word === 'H1' && verse === B )
			.count,
		2
	);
	// The same whichever was opened first.
	assert.deepEqual( lines( getMap( [ 'H3', A ] ) ), lines( map ) );
} );

test( "getVerseMap joins an open word's verses to words on the map in their context", () => {
	// D is there for H9, and is next to C, which has H1.
	const map = getMap( [ A, 'H9' ], 40, 1 );
	assert.equal( distanceOf( map, 'H1', D ), 1 );
	assert.equal( distanceOf( getMap( [ A, 'H9' ] ), 'H1', D ), undefined );
} );
