import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
	getCrossReferences,
	getReferencePosition,
} from './cross-references.js';
import { getMapAddress, getMapSearch } from './cross-reference-map-address.js';
import {
	chooseLabels,
	getAllLinks,
	getBookSpans,
	getLinks,
	getPassageAddress,
	getReferenceAt,
	getVerseLinks,
	getVerseName,
	parseVerse,
	readMapAddress,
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

test( "a map's address is read back as it was written", () => {
	for ( const reference of [
		verse( 'John', 3, 16 ),
		verse( 'I Samuel', 17, 4 ),
		verse( 'Song of Solomon', 1, 2 ),
	] ) {
		const address = getMapAddress( reference, [ 'KJV', 'original' ] );
		assert.deepEqual(
			readMapAddress( address.slice( address.indexOf( '?' ) ) ),
			{
				references: [ reference ],
				versions: [ 'KJV', 'original' ],
				isAll: false,
				words: [],
				isWords: false,
			}
		);
	}
} );

test( 'the address for the whole Bible keeps the verse to go back to', () => {
	const john = verse( 'John', 3, 16 );
	assert.deepEqual(
		readMapAddress( getMapSearch( [ john ], [ 'KJV' ], true ) ),
		{
			references: [ john ],
			versions: [ 'KJV' ],
			isAll: true,
			words: [],
			isWords: false,
		}
	);
	assert.equal(
		readMapAddress( getMapSearch( [ john ], [ 'KJV' ] ) ).isAll,
		false
	);
} );

test( 'the whole Bible can be shown without a verse', () => {
	assert.deepEqual( readMapAddress( getMapSearch( [], [ 'KJV' ], true ) ), {
		references: [],
		versions: [ 'KJV' ],
		isAll: true,
		words: [],
		isWords: false,
	} );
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

test( "an address without a real verse doesn't give one", () => {
	for ( const search of [
		'',
		'?verse=',
		'?verse=nonsense',
		'?verse=Nobody.1.1',
		'?verse=John',
		'?verse=John.3',
		'?verse=John.0.1',
		'?verse=John.99.1',
		'?verse=John.3.99',
		'?verse=John.3.x',
	] ) {
		assert.deepEqual( readMapAddress( search ).references, [], search );
	}
} );

test( "versions that aren't known are dropped, for the KJV if none are left", () => {
	assert.deepEqual(
		readMapAddress( '?verse=John.3.16&versions=ESV,%2Fnope%26' ).versions,
		[ 'ESV' ]
	);
	assert.deepEqual(
		readMapAddress( '?verse=John.3.16&versions=nope' ).versions,
		[ 'KJV' ]
	);
	assert.deepEqual( readMapAddress( '?verse=John.3.16' ).versions, [
		'KJV',
	] );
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

test( 'the address can have several verses, in the order they were added', () => {
	const references = [
		verse( 'Romans', 5, 8 ),
		verse( 'John', 3, 16 ),
		verse( 'Song of Solomon', 1, 2 ),
	];
	assert.deepEqual(
		readMapAddress( getMapSearch( references, [ 'KJV' ] ) ).references,
		references
	);
} );

test( 'verses in the address that are repeated or not real are dropped', () => {
	assert.deepEqual(
		readMapAddress( '?verse=John.3.16,Nobody.1.1,,John.3.16,Romans.5.8' )
			.references,
		[ verse( 'John', 3, 16 ), verse( 'Romans', 5, 8 ) ]
	);
} );

test( 'the address keeps the words and the verses, and which is shown', () => {
	const references = [ verse( 'John', 3, 16 ) ];
	for ( const isWords of [ true, false ] ) {
		assert.deepEqual(
			readMapAddress(
				getMapSearch( references, [ 'KJV' ], false, {
					words: [ 'G26', 'H157' ],
					isWords,
				} )
			),
			{
				references,
				versions: [ 'KJV' ],
				isAll: false,
				words: [ 'G26', 'H157' ],
				isWords,
			}
		);
	}
} );

test( 'the words are shown when the address has only words', () => {
	assert.equal( readMapAddress( '?strongs=G26' ).isWords, true );
	assert.equal(
		readMapAddress( '?strongs=G26&verse=John.3.16' ).isWords,
		false
	);
	assert.equal( readMapAddress( '?view=words' ).isWords, true );
	assert.equal( readMapAddress( '?verse=John.3.16' ).isWords, false );
} );

test( 'words in the address are tidied, and repeated or odd ones dropped', () => {
	assert.deepEqual( readMapAddress( '?strongs=g0026,G26,nope,,h157' ).words, [
		'G26',
		'H157',
	] );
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

test( 'typed verses are understood', () => {
	for ( const [ text, ...expected ] of [
		[ 'John 3:16', 'John', 3, 16 ],
		[ '  john   3:16 ', 'John', 3, 16 ],
		[ 'john3:16', 'John', 3, 16 ],
		[ 'jn 3 16', 'John', 3, 16 ],
		[ 'John 3.16', 'John', 3, 16 ],
		[ 'John 3v16', 'John', 3, 16 ],
		[ 'John 3:16-18', 'John', 3, 16 ],
		[ 'John 3:16\u201318', 'John', 3, 16 ],
		[ '1 John 4:8', 'I John', 4, 8 ],
		[ '1cor 13:4', 'I Corinthians', 13, 4 ],
		[ 'I Corinthians 13:4', 'I Corinthians', 13, 4 ],
		[ '2 Sam 7:1', 'II Samuel', 7, 1 ],
		[ 'Psalm 23:1', 'Psalms', 23, 1 ],
		[ 'ps 23 1', 'Psalms', 23, 1 ],
		[ 'Isa 53:5', 'Isaiah', 53, 5 ],
		[ 'Song of Solomon 1:2', 'Song of Solomon', 1, 2 ],
		[ 'Song of Songs 1:2', 'Song of Solomon', 1, 2 ],
		[ 'phil 4:13', 'Philippians', 4, 13 ],
		[ 'Philemon 6', 'Philemon', 1, 6 ],
		[ 'Jude 5', 'Jude', 1, 5 ],
		[ 'rev 1:1', 'Revelation of John', 1, 1 ],
	] ) {
		assert.deepEqual( parseVerse( text ), verse( ...expected ), text );
	}
} );

test( "typed text that isn't one real verse isn't guessed at", () => {
	for ( const text of [
		'',
		' ',
		'hello',
		'hello 1:1',
		'12:3',
		'John',
		'John 3',
		'John 99:1',
		'John 3:99',
		'John 0:1',
		'J 3:16',
	] ) {
		assert.equal( parseVerse( text ), null, text );
	}
} );

test( 'every verse is understood by the name it is shown with', () => {
	getBookSpans().forEach( ( { book } ) => {
		const first = verse( book, 1, 1 );
		assert.deepEqual( parseVerse( getVerseName( first ) ), first, book );
	} );
} );

test( 'the verse at each place is the one with that position', () => {
	getBookSpans().forEach( ( { book, start } ) => {
		assert.deepEqual( getReferenceAt( start ), verse( book, 1, 1 ) );
	} );
	const john = verse( 'John', 3, 16 );
	assert.deepEqual( getReferenceAt( getReferencePosition( john ) ), john );
} );
