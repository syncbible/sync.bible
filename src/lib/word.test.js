import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getLinkedWords, isValidWord } from './word.js';

const families = {
	G1: { compare: [ 'G25' ] },
	G10: { akin: [ 'G25' ] },
	G2: { akin: [ 'G25' ] },
	G25: { compare: [ 'H5689', 'G5368' ], akin: [ 'G25' ] },
	G5368: { roots: [ 'G5384' ], compare: [ 'G25', 'G2309' ] },
	H5689: {},
};

test( 'getLinkedWords lists the stored links, then the words that point back', () => {
	assert.deepEqual( getLinkedWords( 'G25', families, 'compare' ), [
		'H5689',
		'G5368',
		'G1',
	] );
} );

test( 'getLinkedWords sorts the words that point back by number', () => {
	assert.deepEqual( getLinkedWords( 'G25', families, 'akin' ), [
		'G2',
		'G10',
	] );
} );

test( 'getLinkedWords leaves out the word itself', () => {
	assert.ok( ! getLinkedWords( 'G25', families, 'akin' ).includes( 'G25' ) );
} );

test( 'getLinkedWords gives the words a link points to', () => {
	assert.deepEqual( getLinkedWords( 'H5689', families, 'compare' ), [
		'G25',
	] );
} );

test( 'getLinkedWords gives an empty list when there are none', () => {
	assert.deepEqual( getLinkedWords( 'G5384', families, 'compare' ), [] );
	assert.deepEqual( getLinkedWords( 'G25', families, 'related' ), [] );
} );

test( 'getLinkedWords gives an empty list before the data has loaded', () => {
	assert.deepEqual( getLinkedWords( 'G25', undefined, 'compare' ), [] );
} );

test( 'isValidWord leaves out labels, so tapping them opens nothing', () => {
	assert.equal( isValidWord( 'added' ), false );
	assert.equal( isValidWord( 'quote' ), false );
	assert.equal( isValidWord( 'H430' ), true );
} );
