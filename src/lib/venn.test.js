import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getRegions, getVennGrid, getVennSets } from './venn.js';

// Whether a word's band covers a cell.
const covers = ( band, cell ) =>
	cell.column >= band.columns[ 0 ] &&
	cell.column < band.columns[ 1 ] &&
	cell.row >= band.rows[ 0 ] &&
	cell.row < band.rows[ 1 ];

// Sets for words whose verses meet in every way: verse n is in the sets whose
// bits are set in n.
const getEverySet = ( count ) =>
	Array.from( { length: count }, ( item, index ) => ( {
		positions: Array.from(
			{ length: 2 ** count - 1 },
			( other, n ) => n + 1
		).filter( ( n ) => n & ( 1 << index ) ),
	} ) );

test( "each open word's verses are its set", () => {
	const sets = getVennSets(
		[ 'G26', 'G5368' ],
		[
			{ strongs: 'G26', position: 8 },
			{ strongs: 'G26', position: 100 },
			{ strongs: 'G25', position: 3 },
			{ strongs: 'G26', position: 8 },
			{ strongs: 'G5368', position: 100 },
		]
	);
	assert.deepEqual( sets, [
		{ id: 'G26', positions: [ 8, 100 ] },
		{ id: 'G5368', positions: [ 100 ] },
	] );
} );

test( 'each verse is in the area of the sets it belongs to', () => {
	const regions = getRegions( [
		{ positions: [ 1, 2, 3 ] },
		{ positions: [ 2, 3, 4 ] },
		{ positions: [ 3, 5 ] },
	] );
	assert.deepEqual(
		regions.map( ( { sets, positions } ) => [ sets, positions ] ),
		[
			[ [ 0 ], [ 1 ] ],
			[ [ 0, 1 ], [ 2 ] ],
			[ [ 0, 1, 2 ], [ 3 ] ],
			[ [ 1 ], [ 4 ] ],
			[ [ 2 ], [ 5 ] ],
		]
	);
} );

test( "one word's verses are one cell in one band", () => {
	const grid = getVennGrid( [ { positions: [ 1, 2 ] } ] );
	assert.deepEqual( grid.columns, [ [ 0 ] ] );
	assert.deepEqual( grid.rows, [ [] ] );
	assert.deepEqual( grid.cells, [
		{ column: 0, row: 0, sets: [ 0 ], positions: [ 1, 2 ] },
	] );
	assert.deepEqual( grid.bands, [
		{ set: 0, columns: [ 0, 1 ], rows: [ 0, 1 ] },
	] );
} );

test( 'two words are a band of columns and a band of rows that cross', () => {
	const grid = getVennGrid( [
		{ positions: [ 1, 2, 3 ] },
		{ positions: [ 3, 4 ] },
	] );
	// The first word across, the second down.
	assert.deepEqual( grid.columns, [ [], [ 0 ] ] );
	assert.deepEqual( grid.rows, [ [], [ 1 ] ] );
	assert.deepEqual( grid.cells, [
		{ column: 1, row: 0, sets: [ 0 ], positions: [ 1, 2 ] },
		{ column: 1, row: 1, sets: [ 0, 1 ], positions: [ 3 ] },
		{ column: 0, row: 1, sets: [ 1 ], positions: [ 4 ] },
	] );
	assert.deepEqual( grid.bands, [
		{ set: 0, columns: [ 1, 2 ], rows: [ 0, 2 ] },
		{ set: 1, columns: [ 0, 2 ], rows: [ 1, 2 ] },
	] );
} );

test( 'only the ways words meet that have verses get columns, rows and cells', () => {
	// Nothing is in the first word alone, so it needs no column of its own.
	const grid = getVennGrid( [
		{ positions: [ 3 ] },
		{ positions: [ 3, 4 ] },
	] );
	assert.deepEqual( grid.columns, [ [], [ 0 ] ] );
	assert.deepEqual( grid.rows, [ [ 1 ] ] );
	assert.equal( grid.cells.length, 2 );
} );

[ 3, 4, 5 ].forEach( ( count ) =>
	test( `with ${ count } words, each way they meet is one cell, in the bands of its words and no others`, () => {
		const sets = getEverySet( count );
		const grid = getVennGrid( sets );
		assert.equal( grid.cells.length, 2 ** count - 1 );
		const places = grid.cells.map(
			( { column, row } ) => `${ column },${ row }`
		);
		assert.equal( new Set( places ).size, places.length );
		grid.cells.forEach( ( cell ) => {
			assert.deepEqual( cell.positions, [
				cell.sets.reduce( ( sum, index ) => sum + ( 1 << index ), 0 ),
			] );
			sets.forEach( ( set, index ) =>
				assert.equal(
					grid.bands.some(
						( band ) => band.set === index && covers( band, cell )
					),
					cell.sets.includes( index ),
					`cell ${ cell.sets } and word ${ index }`
				)
			);
		} );
	} )
);

test( 'up to four words are each one rectangle', () => {
	[ 1, 2, 3, 4 ].forEach( ( count ) => {
		const { bands } = getVennGrid( getEverySet( count ) );
		assert.deepEqual(
			bands.map( ( { set } ) => set ),
			Array.from( { length: count }, ( item, index ) => index )
		);
	} );
} );
