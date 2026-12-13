import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	addWord,
	clearWords,
	keepKnown,
	readWords,
	removeWord,
	writeWords,
} from './word-list.js';

const LIST = { words: [ 'G1', 'H2', 'G3' ], current: 'G3' };
const EMPTY = { words: [], current: null };

test( 'readWords reads one word', () => {
	assert.deepEqual( readWords( '?strongs=G1096' ), {
		words: [ 'G1096' ],
		current: 'G1096',
	} );
} );

test( 'readWords reads several words, the last being the current one', () => {
	assert.deepEqual( readWords( '?strongs=G1,H2,G3' ), LIST );
} );

test( 'readWords reads which word is the current one', () => {
	assert.equal( readWords( '?strongs=G1,H2,G3&word=G1' ).current, 'G1' );
	// Unless it isn't one of them.
	assert.equal( readWords( '?strongs=G1,H2,G3&word=G9' ).current, 'G3' );
} );

test( 'readWords tidies numbers and drops any bad or repeated ones', () => {
	assert.deepEqual( readWords( '?strongs=g0001,,H2,nope,G1,%20G3' ), LIST );
} );

test( 'readWords starts from G26 if no words are asked for', () => {
	assert.deepEqual( readWords( '' ), {
		words: [ 'G26' ],
		current: 'G26',
	} );
} );

test( 'writeWords is read back the same', () => {
	assert.equal( writeWords( LIST ), '?strongs=G1,H2,G3' );
	const other = { ...LIST, current: 'H2' };
	assert.equal( writeWords( other ), '?strongs=G1,H2,G3&word=H2' );
	assert.deepEqual( readWords( writeWords( other ) ), other );
} );

test( 'addWord adds a word and makes it the current one', () => {
	assert.deepEqual( addWord( LIST, 'G4' ), {
		words: [ 'G1', 'H2', 'G3', 'G4' ],
		current: 'G4',
	} );
} );

test( 'addWord only makes a word current if it is there already', () => {
	const added = addWord( LIST, 'G1' );
	assert.deepEqual( added, { ...LIST, current: 'G1' } );
	// The same list, so that nothing is laid out again.
	assert.equal( added.words, LIST.words );
} );

test( 'removeWord removes a word', () => {
	assert.deepEqual( removeWord( LIST, 'G1' ), {
		words: [ 'H2', 'G3' ],
		current: 'G3',
	} );
} );

test( 'removeWord makes the last word current if the current one goes', () => {
	assert.deepEqual( removeWord( LIST, 'G3' ), {
		words: [ 'G1', 'H2' ],
		current: 'H2',
	} );
} );

test( 'removeWord can remove the only word', () => {
	assert.deepEqual(
		removeWord( { words: [ 'G1' ], current: 'G1' }, 'G1' ),
		EMPTY
	);
} );

test( 'clearWords removes every word', () => {
	assert.deepEqual( clearWords( LIST ), EMPTY );
} );

test( 'readWords reads an emptied list as empty', () => {
	[ '?strongs=', '?strongs=nope' ].forEach( ( search ) =>
		assert.deepEqual( readWords( search ), EMPTY )
	);
} );

test( 'writeWords writes an empty list so it stays empty', () => {
	assert.equal( writeWords( EMPTY ), '?strongs=' );
} );

test( 'addWord adds a word to an empty list', () => {
	assert.deepEqual( addWord( EMPTY, 'G1' ), {
		words: [ 'G1' ],
		current: 'G1',
	} );
} );

test( 'keepKnown drops words that are not known', () => {
	const isKnown = ( word ) => word !== 'H2';
	assert.deepEqual( keepKnown( LIST, isKnown ), {
		words: [ 'G1', 'G3' ],
		current: 'G3',
	} );
	// The last known word becomes current if the current one goes.
	assert.deepEqual(
		keepKnown( { words: [ 'G1', 'H2' ], current: 'H2' }, isKnown ),
		{ words: [ 'G1' ], current: 'G1' }
	);
	assert.deepEqual(
		keepKnown( { words: [ 'H2' ], current: 'H2' }, isKnown ),
		EMPTY
	);
} );

test( 'keepKnown keeps the same list if every word is known', () => {
	assert.equal(
		keepKnown( LIST, () => true ),
		LIST
	);
} );
