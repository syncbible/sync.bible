import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getGroups } from './groups.js';

const link = ( a, b, strength = 1 ) => ( { a, b, strength } );
const clique = ( ...ids ) =>
	ids.flatMap( ( a, index ) =>
		ids.slice( index + 1 ).map( ( b ) => link( a, b ) )
	);
const left = [ 'a', 'b', 'c', 'd' ];
const right = [ 'w', 'x', 'y', 'z' ];
const links = [ ...clique( ...left ), ...clique( ...right ), link( 'd', 'w' ) ];

test( 'words that are mostly linked to each other are a group', () => {
	assert.deepEqual( getGroups( [ ...left, ...right ], links ), [
		left,
		right,
	] );
} );

test( 'every word is in one group, the largest first', () => {
	const ids = [ 'p', 'q', ...left ];
	const groups = getGroups( ids, [ link( 'p', 'q' ), ...clique( ...left ) ] );
	assert.deepEqual( groups, [ left, [ 'p', 'q' ] ] );
} );

test( 'stronger links decide where a word goes', () => {
	const ids = [ ...left, 'm', ...right ];
	const groups = getGroups( ids, [
		...links,
		link( 'm', 'a', 1 ),
		link( 'm', 'z', 5 ),
	] );
	assert.ok( groups.find( ( group ) => group.includes( 'm' ) ).includes( 'z' ) );
} );

test( 'no words make no groups', () => {
	assert.deepEqual( getGroups( [], [] ), [] );
} );
