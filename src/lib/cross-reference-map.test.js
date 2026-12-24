import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
	getCrossReferences,
	getReferencePosition,
} from './cross-references.js';
import {
	chooseLabels,
	getAllLinks,
	getArcEnds,
	getBookSpans,
	getLinks,
	getNearby,
	getPassageAddress,
	getReferenceAt,
	getVerseLinks,
	getVerseName,
	VERSE_COUNT,
} from './cross-reference-map.js';

const crossReferences = JSON.parse(
	readFileSync(
		new URL( '../../public/data/crossReferences.json', import.meta.url )
	)
);

const verse = ( book, chapter, number ) => ( {
	book,
	chapter,
	verse: number,
} );

test( 'Genesis 1:1, the first verse, has cross references', () => {
	const results = getCrossReferences(
		{ crossReferences },
		verse( 'Genesis', 1, 1 )
	);
	assert.ok( results.some( ( { reference } ) => reference === 'John.1.1' ) );
} );

test( "a verse that doesn't exist has no cross references", () => {
	assert.deepEqual(
		getCrossReferences( { crossReferences }, verse( 'Genesis', 1, 99 ) ),
		[]
	);
} );

// The data has -1 where a verse it links to isn't in the list of verses.
test( 'a link to a verse that is missing from the data is left out', () => {
	const romans = verse( 'Romans', 1, 7 );
	const results = getCrossReferences( { crossReferences }, romans );
	assert.ok( results.length > 1 );
	assert.deepEqual(
		new Set( getLinks( romans, crossReferences ).map( ( { id } ) => id ) ),
		new Set( results.map( ( { reference } ) => reference ) )
	);
} );

test( 'the books cover every verse, in order, with no gaps', () => {
	const books = getBookSpans();
	assert.equal( books.length, 66 );
	assert.equal( books[ 0 ].book, 'Genesis' );
	assert.equal( books[ 0 ].start, 0 );
	assert.equal( books[ 65 ].book, 'Revelation of John' );
	assert.equal( books[ 65 ].end, VERSE_COUNT );
	books.slice( 1 ).forEach( ( { book, start }, index ) => {
		assert.equal( start, books[ index ].end, book );
	} );
	assert.equal( books.filter( ( { isNew } ) => isNew )[ 0 ].book, 'Matthew' );
} );

test( 'the links are those in the panel, in Bible order, each once', () => {
	const john = verse( 'John', 3, 16 );
	const links = getLinks( john, crossReferences );
	const listed = getCrossReferences( { crossReferences }, john ).map(
		( { reference } ) => reference
	);
	assert.ok( links.length > 1 );
	assert.deepEqual(
		new Set( links.map( ( { id } ) => id ) ),
		new Set( listed )
	);
	assert.equal( new Set( links.map( ( { id } ) => id ) ).size, links.length );
	const positions = links.map( ( { position } ) => position );
	assert.deepEqual(
		positions,
		[ ...positions ].sort( ( a, b ) => a - b )
	);
} );

test( 'links merge a verse with a range that starts there, and drop itself', () => {
	// Genesis 1:1 is 0, so 0 is itself and 2 is Genesis 1:3.
	const links = getLinks( verse( 'Genesis', 1, 1 ), [ [ 2, '2-4', 0 ] ] );
	assert.deepEqual( links, [
		{
			id: 'Genesis.1.3',
			reference: verse( 'Genesis', 1, 3 ),
			position: 2,
		},
	] );
} );

// The data has nothing for Revelation 22:21.
test( 'the last verse in the data can be linked', () => {
	const links = getLinks( verse( 'Genesis', 1, 1 ), [ [ VERSE_COUNT - 1 ] ] );
	assert.deepEqual(
		links[ 0 ].reference,
		verse( 'Revelation of John', 22, 20 )
	);
} );

test( 'all the links have each pair of verses once, whichever way it goes', () => {
	assert.deepEqual(
		getAllLinks( [
			// Itself, one that's missing, and a range from the same verse.
			[ 2, '2-4', 0, -1 ],
			[ 2 ],
			[ 0, 1 ],
		] ),
		[
			{ from: 0, to: 2 },
			{ from: 1, to: 2 },
		]
	);
} );

test( "all the links include each of a verse's own", () => {
	const all = new Set(
		getAllLinks( crossReferences ).map(
			( { from, to } ) => `${ from }-${ to }`
		)
	);
	assert.ok( all.size > 300000 );
	for ( const reference of [
		verse( 'John', 3, 16 ),
		verse( 'Genesis', 1, 1 ),
		verse( 'Romans', 1, 7 ),
	] ) {
		const own = getReferencePosition( reference );
		getLinks( reference, crossReferences ).forEach( ( { position } ) => {
			const pair = [ own, position ].sort( ( a, b ) => a - b );
			assert.ok( all.has( pair.join( '-' ) ), pair.join( '-' ) );
		} );
	}
} );

test( 'going to a passage keeps every open version', () => {
	assert.equal(
		getPassageAddress( verse( 'John', 1, 1 ), [ 'KJV', 'original' ] ),
		'../#/KJV/John/1/1/&/original/John/1/1/'
	);
} );

test( 'labels stay a gap apart, in order and within the width', () => {
	const marks = [ 98, 5, 99, 97, 6 ].map( ( x ) => ( {
		id: x,
		x,
		count: 1,
	} ) );
	const labels = chooseLabels( marks, 100, 10 );
	assert.deepEqual(
		labels.map( ( { id } ) => id ),
		[ 5, 6, 97, 98, 99 ]
	);
	labels.forEach( ( { labelX }, index ) => {
		assert.ok( labelX >= 5 && labelX <= 95, String( labelX ) );
		if ( index ) {
			assert.ok( labelX - labels[ index - 1 ].labelX >= 10 - 1e-9 );
		}
	} );
} );

test( 'a label with room stays at its mark', () => {
	assert.equal(
		chooseLabels( [ { id: 'a', x: 50, count: 1 } ], 100, 10 )[ 0 ].labelX,
		50
	);
} );

test( 'the most linked are labelled when there is no room for all', () => {
	const marks = [ 1, 5, 2, 4, 3 ].map( ( count, index ) => ( {
		id: index,
		x: index * 4,
		count,
	} ) );
	assert.deepEqual(
		chooseLabels( marks, 20, 10 ).map( ( { count } ) => count ),
		[ 5, 4 ]
	);
	assert.deepEqual( chooseLabels( marks, 0, 10 ), [] );
} );

test( 'the least linked lose their labels if they would be too far away', () => {
	const marks = [ 5, 1, 4, 2, 3 ].map( ( count, index ) => ( {
		x: 50 + index,
		count,
	} ) );
	// All five would fit, but the outer ones would be 18 away.
	assert.equal( chooseLabels( marks, 100, 10 ).length, 5 );
	const labels = chooseLabels( marks, 100, 10, 10 );
	assert.deepEqual(
		labels.map( ( { count } ) => count ),
		[ 5, 4, 3 ]
	);
	labels.forEach( ( { x, labelX } ) =>
		assert.ok( Math.abs( x - labelX ) <= 10 )
	);
} );

test( 'verses are named as in the panel', () => {
	assert.equal( getVerseName( verse( 'Psalms', 130, 8 ) ), 'Psalm 130:8' );
	assert.equal( getVerseName( verse( 'John', 3, 16 ) ), 'John 3:16' );
} );

test( "one verse's links are the same as its own", () => {
	const john = verse( 'John', 3, 16 );
	const own = getReferencePosition( john );
	const links = getLinks( john, crossReferences );
	const { arcs, listed } = getVerseLinks( [ john ], crossReferences );
	assert.deepEqual(
		arcs,
		links.map( ( { reference, position } ) => ( {
			id: `${ own }-${ position }`,
			from: own,
			to: position,
			reference,
		} ) )
	);
	assert.deepEqual(
		listed,
		links.map( ( { reference, position } ) => ( {
			reference,
			position,
			from: [ own ],
		} ) )
	);
} );

test( 'no verses have no links', () => {
	assert.deepEqual( getVerseLinks( [], crossReferences ), {
		arcs: [],
		listed: [],
	} );
} );

test( 'a verse that several are linked to is listed once, with each of them', () => {
	// Genesis 1:1 and 1:2 both link to 1:5, and only 1:2 to 1:4.
	const { arcs, listed } = getVerseLinks(
		[ verse( 'Genesis', 1, 2 ), verse( 'Genesis', 1, 1 ) ],
		[ [ 4 ], [ 4, 3 ] ]
	);
	assert.deepEqual(
		arcs.map( ( { id } ) => id ),
		[ '1-3', '1-4', '0-4' ]
	);
	assert.deepEqual( listed, [
		{ reference: verse( 'Genesis', 1, 4 ), position: 3, from: [ 1 ] },
		{ reference: verse( 'Genesis', 1, 5 ), position: 4, from: [ 1, 0 ] },
	] );
} );

test( 'two of the verses that are linked have one arc, and are both listed', () => {
	for ( const data of [ [ [ 2 ], [], [ 0 ] ], [ [ '2-4' ] ] ] ) {
		const { arcs, listed } = getVerseLinks(
			[ verse( 'Genesis', 1, 1 ), verse( 'Genesis', 1, 3 ) ],
			data
		);
		assert.deepEqual(
			arcs.map( ( { id } ) => id ),
			[ '0-2' ]
		);
		assert.deepEqual(
			listed.map( ( { position, from } ) => ( { position, from } ) ),
			[
				{ position: 0, from: [ 2 ] },
				{ position: 2, from: [ 0 ] },
			]
		);
	}
} );

test( 'the verse at each place is the one with that position', () => {
	getBookSpans().forEach( ( { book, start } ) => {
		assert.deepEqual( getReferenceAt( start ), verse( book, 1, 1 ) );
	} );
	const john = verse( 'John', 3, 16 );
	assert.deepEqual( getReferenceAt( getReferencePosition( john ) ), john );
} );

test( "a verse's neighbours within its context, nearest first, within its book", () => {
	const verse = ( book, chapter, number ) => ( {
		book,
		chapter,
		verse: number,
	} );
	assert.deepEqual( getNearby( verse( 'John', 3, 16 ), 1 ), [
		{ reference: verse( 'John', 3, 15 ), distance: 1 },
		{ reference: verse( 'John', 3, 17 ), distance: 1 },
	] );
	// Across chapters.
	assert.deepEqual( getNearby( verse( 'John', 4, 1 ), 2 ), [
		{ reference: verse( 'John', 3, 36 ), distance: 1 },
		{ reference: verse( 'John', 4, 2 ), distance: 1 },
		{ reference: verse( 'John', 3, 35 ), distance: 2 },
		{ reference: verse( 'John', 4, 3 ), distance: 2 },
	] );
	// Not into another book.
	assert.deepEqual( getNearby( verse( 'Genesis', 50, 26 ), 1 ), [
		{ reference: verse( 'Genesis', 50, 25 ), distance: 1 },
	] );
	assert.deepEqual( getNearby( verse( 'John', 3, 16 ), 0 ), [] );
} );

test( 'each verse that arcs go to has one dot, from the arc on top', () => {
	const arcs = [
		{ id: 'a', from: 5, to: 20 },
		{ id: 'b', from: 5, to: 10 },
		// The last is drawn on top.
		{ id: 'c', from: 7, to: 20 },
	];
	assert.deepEqual(
		getArcEnds( arcs ).map( ( { id, to } ) => [ id, to ] ),
		[
			[ 'b', 10 ],
			[ 'c', 20 ],
		]
	);
} );

test( "verses with dots of their own don't get another", () => {
	const arcs = [
		{ id: 'a', from: 5, to: 20 },
		{ id: 'b', from: 5, to: 7 },
		{ id: 'c', from: 7, to: 30 },
	];
	assert.deepEqual(
		getArcEnds( arcs, [ 5, 7, 30 ] ).map( ( { to } ) => to ),
		[ 20 ]
	);
	assert.deepEqual( getArcEnds( [] ), [] );
} );
