import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildBranchIndex, buildWordTree, layoutRadial } from './word-tree.js';

// A small made-up lexicon:
//
//   G1 ─┬─ G2 ─── G10
//       └─ G3
//   H5 ─── G3   (G3 has two roots, one Hebrew)
//   G7          (no roots, no branches)
const families = {
	G1: { family: 'G1' },
	G2: { family: 'G1', roots: [ 'G1' ] },
	G3: { family: 'G1', roots: [ 'G1', 'H5' ] },
	G10: { family: 'G1', roots: [ 'G2' ] },
	H5: { family: 'H5' },
	G7: { family: 'G7' },
};

const branches = buildBranchIndex( families );

const ids = ( node ) => node.children.map( ( child ) => child.id );

const allIds = ( node ) => [
	node.id,
	...node.children.flatMap( ( child ) => allIds( child ) ),
];

test( 'buildBranchIndex lists the words that name each word as a root', () => {
	assert.deepEqual( branches.G1, [ 'G2', 'G3' ] );
	assert.deepEqual( branches.G2, [ 'G10' ] );
	assert.deepEqual( branches.H5, [ 'G3' ] );
	assert.equal( branches.G7, undefined );
} );

test( 'buildBranchIndex sorts branches by number, not as text', () => {
	const index = buildBranchIndex( {
		G10: { roots: [ 'G1' ] },
		G2: { roots: [ 'G1' ] },
	} );
	assert.deepEqual( index.G1, [ 'G2', 'G10' ] );
} );

test( 'depth 0 shows only the starting word', () => {
	const tree = buildWordTree( 'G2', 0, families, branches );
	assert.equal( tree.id, 'G2' );
	assert.equal( tree.relation, 'start' );
	assert.deepEqual( tree.children, [] );
} );

test( 'depth 1 shows roots, then branches, marked as such', () => {
	const tree = buildWordTree( 'G2', 1, families, branches );
	assert.deepEqual( ids( tree ), [ 'G1', 'G10' ] );
	assert.equal( tree.children[ 0 ].relation, 'root' );
	assert.equal( tree.children[ 1 ].relation, 'branch' );
	assert.deepEqual( tree.children[ 0 ].children, [] );
} );

test( 'depth 2 follows the roots and branches of those words too', () => {
	const tree = buildWordTree( 'G2', 2, families, branches );
	// G1's other branch, G3, is reached through G1.
	assert.deepEqual( ids( tree.children[ 0 ] ), [ 'G3' ] );
	assert.equal( tree.children[ 0 ].children[ 0 ].relation, 'branch' );
} );

test( 'every word appears once, so the tree never loops back', () => {
	const tree = buildWordTree( 'G1', 10, families, branches );
	const seen = allIds( tree );
	assert.equal( new Set( seen ).size, seen.length );
	assert.deepEqual(
		[ ...seen ].sort(),
		[ 'G1', 'G10', 'G2', 'G3', 'H5' ]
	);
} );

test( 'a word sits at the shallowest depth it can be reached', () => {
	// From G2, G3 is two steps away (via G1); H5 is three (via G3).
	const tree = buildWordTree( 'G2', 3, families, branches );
	const g1 = tree.children[ 0 ];
	const g3 = g1.children[ 0 ];
	assert.equal( g3.id, 'G3' );
	assert.deepEqual( ids( g3 ), [ 'H5' ] );
	assert.equal( g3.children[ 0 ].relation, 'root' );
} );

test( 'roots can cross from Greek into Hebrew', () => {
	const tree = buildWordTree( 'G3', 1, families, branches );
	assert.deepEqual( ids( tree ), [ 'G1', 'H5' ] );
} );

test( 'a word with no roots or branches has no children', () => {
	const tree = buildWordTree( 'G7', 3, families, branches );
	assert.deepEqual( tree.children, [] );
} );

test( 'an unknown number still gives a single node', () => {
	const tree = buildWordTree( 'G99999', 3, families, branches );
	assert.equal( tree.id, 'G99999' );
	assert.deepEqual( tree.children, [] );
} );

test( 'layoutRadial puts the start in the middle and each level on its own ring', () => {
	const tree = buildWordTree( 'G2', 2, families, branches );
	const nodes = layoutRadial( tree, 100 );
	const byId = Object.fromEntries( nodes.map( ( node ) => [ node.id, node ] ) );

	assert.equal( nodes.length, 4 );
	assert.equal( byId.G2.x, 0 );
	assert.equal( byId.G2.y, 0 );
	for ( const [ id, depth ] of [ [ 'G1', 1 ], [ 'G10', 1 ], [ 'G3', 2 ] ] ) {
		const radius = Math.hypot( byId[ id ].x, byId[ id ].y );
		assert.ok(
			Math.abs( radius - depth * 100 ) < 1e-9,
			`${ id } should be on ring ${ depth }`
		);
	}
	assert.equal( byId.G3.parent, 'G1' );
} );

test( 'layoutRadial gives sibling leaves different angles', () => {
	const tree = buildWordTree( 'G1', 1, families, branches );
	const nodes = layoutRadial( tree, 100 );
	const angles = nodes
		.filter( ( node ) => node.depth === 1 )
		.map( ( node ) => node.angle );
	assert.equal( new Set( angles ).size, angles.length );
} );
