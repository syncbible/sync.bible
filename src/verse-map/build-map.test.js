import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getWordVerses } from '../lib/verse-map.js';
import { buildMap, changeMap } from './build-map.js';

const text = {
	Genesis: [
		[
			[
				[ 'one', 'H1' ],
				[ 'two', 'H2' ],
				[ 'three', 'H3' ],
			],
			[
				[ 'ONE', 'H1' ],
				[ 'four', 'H4' ],
			],
			[
				[ 'TWO', 'H2' ],
				[ 'four', 'H4' ],
			],
			[
				[ 'three', 'H3' ],
				[ 'ONE', 'H1' ],
			],
		],
	],
};
const source = {
	getVerse: ( { book, chapter, verse } ) =>
		text[ book ][ chapter - 1 ][ verse - 1 ],
	getVerses: ( strongs ) => getWordVerses( text, strongs ),
	getNearby: () => [],
	getEnglish: () => ( {} ),
	usualEnglish: {},
};
const A = 'Genesis.1.1';
const open = ( ...ids ) => ids.map( ( id ) => ( { id, limit: 40 } ) );
const getPlaces = ( { nodes } ) =>
	nodes.map( ( { id, x, y } ) => ( { id, x, y } ) );

test( 'changeMap lays the map out again when something is closed', () => {
	const fresh = buildMap( open( A, 'H1' ), source );
	const before = buildMap( open( A, 'H1', 'H2' ), source );
	const map = changeMap( open( A, 'H1' ), before, source );
	assert.deepEqual( getPlaces( map ), getPlaces( fresh ) );
	assert.equal( map.from, 'H2' );
	assert.equal( map.isRedrawn, true );

	// Even if something was dragged.
	const dragged = {
		...before,
		nodes: before.nodes.map( ( node ) =>
			node.id === 'H1'
				? { ...node, x: 2000, y: 2000, isPlaced: true }
				: node
		),
	};
	assert.deepEqual(
		getPlaces( changeMap( open( A, 'H1' ), dragged, source ) ),
		getPlaces( fresh )
	);
} );

test( "changeMap keeps a word's label when the verse it's from closes", () => {
	const before = buildMap( open( A, 'H1' ), source );
	const map = changeMap( open( 'H1' ), before, source );
	assert.deepEqual( map.nodes.find( ( { id } ) => id === 'H1' ).forms, [
		'one',
	] );
} );

test( 'changeMap keeps the map about where it is when something is opened', () => {
	const before = buildMap( open( A, 'H1' ), source );
	const map = changeMap( open( A, 'H1', 'H2' ), before, source );
	assert.ok( ! map.isRedrawn );
	assert.ok( map.nodes.length > before.nodes.length );
} );
