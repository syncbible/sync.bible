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

test( 'a word shows its roots, then its branches, marked as such', () => {
	const tree = buildWordTree( 'G2', families, branches );
	assert.equal( tree.relation, 'start' );
	assert.deepEqual( ids( tree ), [ 'G1', 'G10' ] );
	assert.equal( tree.children[ 0 ].relation, 'root' );
	assert.equal( tree.children[ 1 ].relation, 'branch' );
	assert.deepEqual( tree.children[ 0 ].children, [] );
} );

test( 'branches of branches are followed', () => {
	const tree = buildWordTree( 'G1', families, branches );
	assert.deepEqual( ids( tree ), [ 'G2', 'G3' ] );
	const g2 = tree.children[ 0 ];
	assert.deepEqual( ids( g2 ), [ 'G10' ] );
	assert.equal( g2.children[ 0 ].relation, 'branch' );
} );

test( 'roots of roots are followed', () => {
	const tree = buildWordTree( 'G10', families, branches );
	assert.deepEqual( ids( tree ), [ 'G2' ] );
	const g2 = tree.children[ 0 ];
	assert.deepEqual( ids( g2 ), [ 'G1' ] );
	assert.equal( g2.children[ 0 ].relation, 'root' );
} );

test( 'the whole depth is followed', () => {
	// G1 ← G2 ← … ← G20
	const chain = { G1: {} };
	for ( let i = 2; i <= 20; i++ ) {
		chain[ `G${ i }` ] = { roots: [ `G${ i - 1 }` ] };
	}
	const index = buildBranchIndex( chain );
	assert.equal( allIds( buildWordTree( 'G1', chain, index ) ).length, 20 );
	assert.equal( allIds( buildWordTree( 'G20', chain, index ) ).length, 20 );
} );

test( "a root's other branches are left out", () => {
	// G3 is another branch of G1, which is a root of G2.
	const tree = buildWordTree( 'G2', families, branches );
	assert.deepEqual( allIds( tree ).sort(), [ 'G1', 'G10', 'G2' ] );
} );

test( "a branch's other roots are left out", () => {
	// H5 is another root of G3, which is a branch of G1.
	const tree = buildWordTree( 'G1', families, branches );
	assert.deepEqual( allIds( tree ).sort(), [ 'G1', 'G10', 'G2', 'G3' ] );
} );

test( 'every word appears once, so the tree never loops back', () => {
	// G1 and G2 each name the other as a root.
	const loop = {
		G1: { roots: [ 'G2' ] },
		G2: { roots: [ 'G1' ] },
	};
	const tree = buildWordTree( 'G1', loop, buildBranchIndex( loop ) );
	assert.deepEqual( allIds( tree ), [ 'G1', 'G2' ] );
} );

test( 'a word sits at the shallowest depth it can be reached', () => {
	// G1 is a root of G3 directly, as well as of its root G2.
	const shortcut = {
		G1: {},
		G2: { roots: [ 'G1' ] },
		G3: { roots: [ 'G2', 'G1' ] },
	};
	const tree = buildWordTree( 'G3', shortcut, buildBranchIndex( shortcut ) );
	assert.deepEqual( ids( tree ), [ 'G1', 'G2' ] );
	assert.deepEqual( ids( tree.children[ 1 ] ), [] );
} );

test( 'roots can cross from Greek into Hebrew', () => {
	const tree = buildWordTree( 'G3', families, branches );
	assert.deepEqual( ids( tree ), [ 'G1', 'H5' ] );
} );

test( 'a word with no roots or branches has no children', () => {
	const tree = buildWordTree( 'G7', families, branches );
	assert.deepEqual( tree.children, [] );
} );

test( 'an unknown number still gives a single node', () => {
	const tree = buildWordTree( 'G99999', families, branches );
	assert.equal( tree.id, 'G99999' );
	assert.deepEqual( tree.children, [] );
} );

const GAPS = { levelGap: 100, siblingGap: 20 };

const layout = ( start ) => {
	const nodes = layoutTree(
		buildWordTree( start, families, branches ),
		GAPS
	);
	return Object.fromEntries( nodes.map( ( node ) => [ node.id, node ] ) );
};

test( 'layoutTree puts the starting word on the ground at the middle', () => {
	const byId = layout( 'G2' );
	assert.equal( byId.G2.x, 0 );
	assert.equal( byId.G2.y, 0 );
	assert.equal( byId.G2.side, null );
} );

test( 'layoutTree grows branches up and roots down, one level per step', () => {
	const byId = layout( 'G2' );
	assert.equal( byId.G10.y, -100 );
	assert.equal( byId.G10.side, 'up' );
	assert.equal( byId.G1.y, 100 );
	assert.equal( byId.G1.side, 'down' );
} );

test( 'layoutTree puts all the branches above ground, all the roots below', () => {
	const byId = layout( 'G1' );
	assert.equal( byId.G2.y, -100 );
	assert.equal( byId.G10.y, -200 );
	const roots = layout( 'G10' );
	assert.equal( roots.G2.y, 100 );
	assert.equal( roots.G1.y, 200 );
} );

test( 'layoutTree gives every word its own column', () => {
	[ 'G1', 'G2', 'G3', 'H5' ].forEach( ( start ) => {
		const xs = layoutTree(
			buildWordTree( start, families, branches ),
			GAPS
		).map( ( node ) => node.x );
		assert.equal( new Set( xs ).size, xs.length, start );
	} );
} );

test( 'layoutTree spaces words in a row at least a sibling gap apart', () => {
	const nodes = layoutTree( buildWordTree( 'G1', families, branches ), GAPS );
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
	const flat = {
		G1: {},
		G2: { roots: [ 'G1' ] },
		G3: { roots: [ 'G1' ] },
	};
	const nodes = layoutTree(
		buildWordTree( 'G1', flat, buildBranchIndex( flat ) ),
		GAPS
	);
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	assert.equal( ( byId.G2.x + byId.G3.x ) / 2, byId.G1.x );
} );
