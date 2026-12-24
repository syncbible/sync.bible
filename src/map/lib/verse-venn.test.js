import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getVerseSets } from './verse-venn.js';

const verses = {
	A: [
		[ 'x', 'G1' ],
		[ 'y', 'G2' ],
		[ 'x', 'G1' ],
		[ 'z', 'Hb' ],
	],
	B: [
		[ 'y', 'G2' ],
		[ 'w', 'G3' ],
	],
	C: [ [ 'v', 'G4' ] ],
};
const getSets = ( options = {} ) =>
	getVerseSets( {
		references: [ 'A', 'B' ],
		getVerse: ( reference ) => verses[ reference ],
		...options,
	} );

test( "each verse's words, each once, by where they are in the list of words", () => {
	assert.deepEqual( getSets(), {
		// Not the one with no number.
		words: [ 'G1', 'G2', 'G3' ],
		sets: [ { positions: [ 0, 1 ] }, { positions: [ 1, 2 ] } ],
	} );
} );

test( "only the verses' words that are rare enough", () => {
	assert.deepEqual( getSets( { isRare: ( strongs ) => strongs !== 'G2' } ), {
		words: [ 'G1', 'G3' ],
		sets: [ { positions: [ 0 ] }, { positions: [ 1 ] } ],
	} );
} );

test( 'the words of the verses nearby count as the verse’s', () => {
	const { words, sets } = getSets( {
		getNearby: ( reference ) =>
			reference === 'B' ? [ { reference: 'C' } ] : [],
	} );
	assert.deepEqual( words, [ 'G1', 'G2', 'G3', 'G4' ] );
	assert.deepEqual( sets[ 1 ].positions, [ 1, 2, 3 ] );
} );

test( 'a verse that isn’t in the text has no words', () => {
	assert.deepEqual( getSets( { references: [ 'nope' ] } ), {
		words: [],
		sets: [ { positions: [] } ],
	} );
} );
