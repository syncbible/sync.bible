import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	getNextChapterNumber,
	getNextInGrid,
	getNextInList,
	getNextWordPosition,
} from './keyboard-navigation.js';

// Three verses, each starting with its number: one with 3 words, one with none
// to choose, like a verse with no Strong's numbers, and one with 2 words.
const verses = [ 4, 1, 3 ];
const move = ( verse, word, key, isRTL = false ) =>
	getNextWordPosition( verses, { verse, word }, key, isRTL );

test( 'left and right move by word', () => {
	assert.deepEqual( move( 0, 1, 'ArrowRight' ), { verse: 0, word: 2 } );
	assert.deepEqual( move( 0, 2, 'ArrowLeft' ), { verse: 0, word: 1 } );
} );

test( 'the verse number is before the first word', () => {
	assert.deepEqual( move( 0, 1, 'ArrowLeft' ), { verse: 0, word: 0 } );
	assert.deepEqual( move( 0, 0, 'ArrowRight' ), { verse: 0, word: 1 } );
} );

test( 'left and right carry on into the next verse', () => {
	assert.deepEqual( move( 0, 3, 'ArrowRight' ), { verse: 1, word: 0 } );
	assert.deepEqual( move( 1, 0, 'ArrowRight' ), { verse: 2, word: 0 } );
	assert.deepEqual( move( 1, 0, 'ArrowLeft' ), { verse: 0, word: 3 } );
} );

test( 'left and right follow the direction of the text', () => {
	assert.deepEqual( move( 0, 1, 'ArrowLeft', true ), { verse: 0, word: 2 } );
	assert.deepEqual( move( 0, 1, 'ArrowRight', true ), { verse: 0, word: 0 } );
} );

test( 'up and down move to the first word of a verse', () => {
	assert.deepEqual( move( 1, 0, 'ArrowDown' ), { verse: 2, word: 1 } );
	assert.deepEqual( move( 1, 0, 'ArrowUp' ), { verse: 0, word: 1 } );
	// Or to its number, if it has no words.
	assert.deepEqual( move( 0, 3, 'ArrowDown' ), { verse: 1, word: 0 } );
} );

test( 'verses that have not loaded are skipped', () => {
	const position = { verse: 0, word: 1 };
	assert.deepEqual(
		getNextWordPosition( [ 2, 0, 2 ], position, 'ArrowDown' ),
		{
			verse: 2,
			word: 1,
		}
	);
} );

test( 'home and end move within a verse', () => {
	assert.deepEqual( move( 0, 2, 'Home' ), { verse: 0, word: 0 } );
	assert.deepEqual( move( 0, 2, 'End' ), { verse: 0, word: 3 } );
} );

test( 'there is nowhere to go past the first and last verses', () => {
	assert.equal( move( 0, 0, 'ArrowLeft' ), null );
	assert.equal( move( 0, 1, 'ArrowUp' ), null );
	assert.equal( move( 2, 2, 'ArrowRight' ), null );
	assert.equal( move( 2, 2, 'ArrowDown' ), null );
	assert.equal( move( 0, 0, 'a' ), null );
} );

test( 'up and down move through a list of results', () => {
	assert.equal( getNextInList( 0, 3, 'ArrowDown' ), 1 );
	assert.equal( getNextInList( 1, 3, 'ArrowUp' ), 0 );
	assert.equal( getNextInList( 0, 3, 'End' ), 2 );
	assert.equal( getNextInList( 2, 3, 'Home' ), 0 );
	assert.equal( getNextInList( 0, 3, 'ArrowUp' ), null );
	assert.equal( getNextInList( 2, 3, 'ArrowDown' ), null );
	assert.equal( getNextInList( 1, 3, 'ArrowRight' ), null );
} );

// Items 10 wide and 10 high, at these columns and rows.
const grid = ( positions ) =>
	positions.map( ( [ column, row ] ) => ( {
		left: column * 10,
		right: column * 10 + 10,
		top: row * 10,
		bottom: row * 10 + 10,
	} ) );

test( 'books are chosen in two columns', () => {
	// 0 3
	// 1 4
	// 2
	const books = grid( [
		[ 0, 0 ],
		[ 0, 1 ],
		[ 0, 2 ],
		[ 1, 0 ],
		[ 1, 1 ],
	] );
	assert.equal( getNextInGrid( books, 0, 'ArrowDown' ), 1 );
	assert.equal( getNextInGrid( books, 1, 'ArrowUp' ), 0 );
	assert.equal( getNextInGrid( books, 1, 'ArrowRight' ), 4 );
	assert.equal( getNextInGrid( books, 4, 'ArrowLeft' ), 1 );
	assert.equal( getNextInGrid( books, 2, 'ArrowDown' ), null );
	assert.equal( getNextInGrid( books, 4, 'ArrowDown' ), null );
	assert.equal( getNextInGrid( books, 4, 'ArrowRight' ), null );
	// No book beside this one.
	assert.equal( getNextInGrid( books, 2, 'ArrowRight' ), null );
	assert.equal( getNextInGrid( books, 4, 'Home' ), 0 );
	assert.equal( getNextInGrid( books, 0, 'End' ), 4 );
} );

test( 'chapters are chosen in rows, however many fit in one', () => {
	// 0 1 2
	// 3 4
	const chapters = grid( [
		[ 0, 0 ],
		[ 1, 0 ],
		[ 2, 0 ],
		[ 0, 1 ],
		[ 1, 1 ],
	] );
	const next = ( index, key, isRTL = false ) =>
		getNextInGrid( chapters, index, key, { wraps: true, isRTL } );
	assert.equal( next( 1, 'ArrowDown' ), 4 );
	assert.equal( next( 4, 'ArrowUp' ), 1 );
	// The last one, when the last row is short.
	assert.equal( next( 2, 'ArrowDown' ), 4 );
	assert.equal( next( 3, 'ArrowDown' ), null );
	// Left and right carry on into the next row.
	assert.equal( next( 2, 'ArrowRight' ), 3 );
	assert.equal( next( 3, 'ArrowLeft' ), 2 );
	assert.equal( next( 4, 'ArrowRight' ), null );
	assert.equal( next( 0, 'ArrowLeft', true ), 1 );
} );

test( 'the chapter slider stays within the book', () => {
	assert.equal( getNextChapterNumber( 1, 50, 'ArrowRight' ), 2 );
	assert.equal( getNextChapterNumber( 2, 50, 'ArrowLeft' ), 1 );
	assert.equal( getNextChapterNumber( 1, 50, 'ArrowLeft' ), 1 );
	assert.equal( getNextChapterNumber( 50, 50, 'ArrowRight' ), 50 );
	assert.equal( getNextChapterNumber( 5, 50, 'PageDown' ), 15 );
	assert.equal( getNextChapterNumber( 45, 50, 'PageDown' ), 50 );
	assert.equal( getNextChapterNumber( 5, 50, 'PageUp' ), 1 );
	assert.equal( getNextChapterNumber( 5, 50, 'Home' ), 1 );
	assert.equal( getNextChapterNumber( 5, 50, 'End' ), 50 );
	assert.equal( getNextChapterNumber( 5, 50, 'Enter' ), null );
} );
