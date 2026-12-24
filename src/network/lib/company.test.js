import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getAround,
	getCompanions,
	getCompany,
	getNetwork,
	getVersesTogether,
	LEAST_TOGETHER,
	MOST_LINKS,
} from './company.js';
import { getWords } from './words.js';

const read = ( path ) =>
	JSON.parse(
		readFileSync( new URL( `../../../${ path }`, import.meta.url ) )
	);
const words = getWords( read( 'public/bibles/original.json' ).books );
const english = read( 'src/map/english-words.json' );
const hebrew = getCompany( words, english, 'H' );
const greek = getCompany( words, english, 'G' );

const LION = 'H738';
const BEAR = 'H1677';
const ROAR = 'H7580';
const ids = ( list ) => list.map( ( { strongs } ) => strongs );

test( 'words keep company with those they are often in verses with', () => {
	const lion = ids( getCompanions( hebrew, LION, 8 ) );
	assert.ok( lion.includes( BEAR ) );
	assert.ok( lion.includes( ROAR ) );
	// Light and darkness; faith and love.
	assert.equal( getCompanions( hebrew, 'H216', 1 )[ 0 ].strongs, 'H2822' );
	assert.ok( ids( getCompanions( greek, 'G4102', 5 ) ).includes( 'G26' ) );
} );

test( 'companions come strongest first, and go both ways', () => {
	const found = getCompanions( hebrew, LION, 8 );
	found.forEach( ( { strength }, index ) =>
		assert.ok( index === 0 || strength <= found[ index - 1 ].strength )
	);
	assert.ok( ids( getCompanions( hebrew, BEAR, 8 ) ).includes( LION ) );
} );

test( 'a word with no company has none', () => {
	assert.deepEqual( getCompanions( hebrew, 'H99999', 8 ), [] );
} );

test( 'pairs are together often enough, and more than by chance', () => {
	[ hebrew, greek ].forEach( ( pairs ) =>
		pairs.forEach( ( { a, b, together, strength } ) => {
			assert.ok( together >= LEAST_TOGETHER, `${ a } ${ b }` );
			assert.ok( strength > 0, `${ a } ${ b }` );
		} )
	);
} );

test( 'pairs are in one language, and leave out names', () => {
	hebrew.forEach( ( { a, b } ) => assert.ok( a[ 0 ] + b[ 0 ] === 'HH' ) );
	greek.forEach( ( { a, b } ) => assert.ok( a[ 0 ] + b[ 0 ] === 'GG' ) );
	[ ...hebrew, ...greek ]
		.flatMap( ( { a, b } ) => [ a, b ] )
		.forEach( ( strongs ) =>
			assert.doesNotMatch( english[ strongs ], /[A-Z]/ )
		);
} );

test( 'the verses are those with both words', () => {
	const pair = hebrew.find(
		( { a, b } ) => [ a, b ].sort().join() === [ LION, BEAR ].sort().join()
	);
	const verses = getVersesTogether( words, LION, BEAR );
	assert.equal( verses.length, pair.together );
	assert.ok( verses.includes( 'I Samuel.17.34' ) );
} );

test( 'the network has the number of words asked for, all linked', () => {
	const { nodes, links } = getNetwork( hebrew, 150 );
	assert.equal( nodes.length, 150 );
	const linked = new Set( links.flatMap( ( { a, b } ) => [ a, b ] ) );
	assert.deepEqual( [ ...linked ].sort(), [ ...nodes ].sort() );
} );

test( 'every link is one of the strongest for one of its words', () => {
	const { nodes, links } = getNetwork( hebrew, 150 );
	const onMap = new Set( nodes );
	const isStrongest = ( strongs, other ) =>
		ids(
			getCompanions( hebrew, strongs, Infinity ).filter( ( item ) =>
				onMap.has( item.strongs )
			)
		)
			.slice( 0, MOST_LINKS )
			.includes( other );
	links.forEach( ( { a, b } ) =>
		assert.ok( isStrongest( a, b ) || isStrongest( b, a ) )
	);
} );

test( 'around a word are its companions, and the links between them', () => {
	const { nodes, links } = getAround( hebrew, LION, 8 );
	assert.deepEqual( nodes, [
		LION,
		...ids( getCompanions( hebrew, LION, 8 ) ),
	] );
	assert.equal(
		links.filter( ( { a, b } ) => a === LION || b === LION ).length,
		8
	);
	links.forEach( ( { a, b } ) =>
		assert.ok( nodes.includes( a ) && nodes.includes( b ) )
	);
} );
