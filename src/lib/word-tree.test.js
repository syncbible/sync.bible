import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildBranchIndex, buildWordTree, layoutTree } from './word-tree.js';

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
	assert.deepEqual( [ ...seen ].sort(), [ 'G1', 'G10', 'G2', 'G3', 'H5' ] );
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

const GAPS = { levelGap: 100, siblingGap: 20 };

const layout = ( start, depth ) => {
	const nodes = layoutTree(
		buildWordTree( start, depth, families, branches ),
		GAPS
	);
	return Object.fromEntries( nodes.map( ( node ) => [ node.id, node ] ) );
};

test( 'layoutTree puts the starting word on the ground at the middle', () => {
	const byId = layout( 'G2', 2 );
	assert.equal( byId.G2.x, 0 );
	assert.equal( byId.G2.y, 0 );
	assert.equal( byId.G2.side, null );
} );

test( 'layoutTree grows branches up and roots down, one level per step', () => {
	const byId = layout( 'G2', 1 );
	assert.equal( byId.G10.y, -100 );
	assert.equal( byId.G10.side, 'up' );
	assert.equal( byId.G1.y, 100 );
	assert.equal( byId.G1.side, 'down' );
} );

test( "layoutTree grows a root's branches back up from it", () => {
	// G3 is a branch of G1, which is a root of the start, so G3 sits one
	// level above G1: back on the ground.
	const byId = layout( 'G2', 2 );
	assert.equal( byId.G3.relation, 'branch' );
	assert.equal( byId.G3.side, 'up' );
	assert.equal( byId.G3.y, 0 );
	assert.equal( byId.G3.parent, 'G1' );
} );

test( "layoutTree hangs a branch's roots back down from it", () => {
	// H5 is a root of G3, which is a branch of the start.
	const byId = layout( 'G1', 2 );
	assert.equal( byId.G3.y, -100 );
	assert.equal( byId.H5.relation, 'root' );
	assert.equal( byId.H5.side, 'down' );
	assert.equal( byId.H5.y, 0 );
} );

test( 'layoutTree gives every word its own column', () => {
	[ 'G1', 'G2', 'G3', 'H5' ].forEach( ( start ) => {
		const xs = layoutTree(
			buildWordTree( start, 3, families, branches ),
			GAPS
		).map( ( node ) => node.x );
		assert.equal( new Set( xs ).size, xs.length, start );
	} );
} );

test( 'layoutTree spaces words in a row at least a sibling gap apart', () => {
	const nodes = layoutTree(
		buildWordTree( 'G1', 2, families, branches ),
		GAPS
	);
	const rows = {};
	nodes.forEach( ( node ) =>
		( rows[ node.y ] = rows[ node.y ] || [] ).push( node.x )
	);
	Object.values( rows ).forEach( ( xs ) => {
		xs.sort( ( a, b ) => a - b );
		for ( let i = 1; i < xs.length; i++ ) {
			assert.ok( xs[ i ] - xs[ i - 1 ] >= 20 );
		}
	} );
} );

test( 'layoutTree centres a word over its children', () => {
	// From G1, G2 and G3 are branches; G10 and H5 hang off them.
	const nodes = layoutTree(
		buildWordTree( 'G1', 1, families, branches ),
		GAPS
	);
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	assert.equal( ( byId.G2.x + byId.G3.x ) / 2, byId.G1.x );
} );

test( "layoutTree can leave room for the starting word's label", () => {
	// From G1, H5 comes back down to the ground, right of the start.
	const nodes = layoutTree( buildWordTree( 'G1', 2, families, branches ), {
		...GAPS,
		startLabelWidth: 100,
	} );
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	assert.equal( byId.H5.y, 0 );
	assert.ok( byId.H5.x >= 100 );
} );

test( "layoutTree only moves words on the ground for the start's label", () => {
	// From G3, H5 is a root to the right: below ground, clear of the label.
	const nodes = layoutTree( buildWordTree( 'G3', 1, families, branches ), {
		...GAPS,
		startLabelWidth: 100,
	} );
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	assert.equal( byId.H5.y, 100 );
	assert.equal( byId.H5.x, 20 );
} );
