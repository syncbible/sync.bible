import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createSearchItem, getSearchUses } from './search-list.js';
import { getWordListMatches, getWordListRows } from './word-list-rows.js';

const terms = {
	word: 'living water',
	lemma: '',
	morph: '',
	version: 'KJV',
	clusivity: 'exclusive',
	range: 'verse',
	strict: true,
	phrase: false,
};
const LIVING_WATER = createSearchItem( terms );
const LOVE = createSearchItem( { ...terms, word: 'love' } );

// John 4 has 54 verses, Jeremiah 2 has 37.
const VERSES = { 'John.4': 54, 'Jeremiah.2': 37 };
const numberOfVerses = ( { book, chapter } ) => VERSES[ book + '.' + chapter ];

const results = ( ...references ) =>
	references.map( ( reference ) => ( { reference, matchDetails: null } ) );

test( "a search's results are listed in Bible order with the verse either side", () => {
	const uses = getSearchUses(
		LIVING_WATER,
		results( 'John.4.10', 'Jeremiah.2.13' )
	);
	assert.deepEqual(
		getWordListRows(
			getWordListMatches( uses, 1, 'overlap' ),
			[],
			numberOfVerses
		),
		[
			'Jeremiah.2.12',
			'Jeremiah.2.13',
			'Jeremiah.2.14',
			'John.4.9',
			'John.4.10',
			'John.4.11',
		]
	);
} );

test( 'a verse with several matches is listed once', () => {
	const uses = getSearchUses(
		LIVING_WATER,
		results( 'John.4.10', 'John.4.10', 'John.4.11' )
	);
	assert.deepEqual( getWordListMatches( uses, 1, 'overlap' ), [
		'John.4.10',
		'John.4.11',
	] );
} );

test( 'several matches of one search in a verse are not an overlap', () => {
	const uses = [
		...getSearchUses( LIVING_WATER, results( 'John.4.10', 'John.4.10' ) ),
		...getSearchUses( LOVE, results( 'John.4.20' ) ),
	];
	assert.deepEqual( getWordListMatches( uses, 2, 'overlap' ), [] );
} );

test( 'two searches list the verses in both, or in either when set to all', () => {
	const uses = [
		...getSearchUses( LIVING_WATER, results( 'John.4.10', 'John.4.11' ) ),
		...getSearchUses( LOVE, results( 'John.4.11', 'John.4.20' ) ),
	];
	assert.deepEqual( getWordListMatches( uses, 2, 'overlap' ), [
		'John.4.11',
	] );
	assert.deepEqual( getWordListMatches( uses, 2, 'all' ), [
		'John.4.10',
		'John.4.11',
		'John.4.20',
	] );
} );

test( 'a search can overlap with a word', () => {
	const uses = [
		...getSearchUses( LIVING_WATER, results( 'John.4.10', 'John.4.11' ) ),
		{ word: 'G5204', reference: 'John.4.10' },
	];
	assert.deepEqual( getWordListMatches( uses, 2, 'overlap' ), [
		'John.4.10',
	] );
} );

test( 'a search with no results lists nothing', () => {
	// The saved results of a search that found nothing are text.
	[ [], 'No results', undefined ].forEach( ( noResults ) =>
		assert.deepEqual( getSearchUses( LIVING_WATER, noResults ), [] )
	);
} );
