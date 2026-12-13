import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	buildFamilyTree,
	getBranches,
	getFamilyOf,
	layoutTree,
	layoutWords,
} from './word-tree.js';

// A small made-up lexicon:
//
//   G1 ─┬─ G2 ─┬─ G3
//       │      └─ G10
//       └─ G4
//   H5 ─── H6
//   G7
//
// G3 is also from H5, and G10 is also from G4.
const families = {
	G1: { family: 'G1' },
	G2: { family: 'G1', roots: [ 'G1' ] },
	G10: { family: 'G1', roots: [ 'G2', 'G4' ] },
	G3: { family: 'G1', roots: [ 'G2', 'H5' ] },
	G4: { family: 'G1', roots: [ 'G1' ] },
	H5: { family: 'H5' },
	H6: { family: 'H5', roots: [ 'H5' ] },
	G7: { family: 'G7' },
	// A count of something that isn't a word.
	Hb: { count: 2 },
};

const ids = ( node ) => node.children.map( ( child ) => child.id );

const allIds = ( node ) => [
	node.id,
	...node.children.flatMap( ( child ) => allIds( child ) ),
];

test( "getFamilyOf gives the word at the head of a word's family", () => {
	assert.equal( getFamilyOf( 'G10', families ), 'G1' );
	assert.equal( getFamilyOf( 'G1', families ), 'G1' );
} );

test( 'getFamilyOf gives an unknown word itself', () => {
	assert.equal( getFamilyOf( 'G99999', families ), 'G99999' );
} );

test( 'a family tree has every word in the family and no others', () => {
	const tree = buildFamilyTree( 'G1', families );
	assert.equal( tree.id, 'G1' );
	assert.deepEqual( allIds( tree ).sort(), [
		'G1',
		'G10',
		'G2',
		'G3',
		'G4',
	] );
} );

test( 'words hang from their first root, in number order', () => {
	const tree = buildFamilyTree( 'G1', families );
	assert.deepEqual( ids( tree ), [ 'G2', 'G4' ] );
	assert.deepEqual( ids( tree.children[ 0 ] ), [ 'G3', 'G10' ] );
	assert.deepEqual( ids( tree.children[ 1 ] ), [] );
} );

test( "a compound hangs from its first root that's in its family", () => {
	// Like συγγενής, from σύν, a prefix, and γένος, whose family it's in.
	const compound = {
		G1: { family: 'G1' },
		G2: { family: 'G2' },
		G3: { family: 'G2', roots: [ 'G1', 'G2' ] },
	};
	assert.deepEqual( ids( buildFamilyTree( 'G2', compound ) ), [ 'G3' ] );
	assert.deepEqual( ids( buildFamilyTree( 'G1', compound ) ), [] );
} );

test( 'words given room come first among their siblings', () => {
	const tree = buildFamilyTree( 'G1', families, { G4: 1, G10: 2 } );
	assert.deepEqual( ids( tree ), [ 'G4', 'G2' ] );
	assert.deepEqual( ids( tree.children[ 1 ] ), [ 'G10', 'G3' ] );
	assert.equal( tree.children[ 0 ].room, 1 );
	assert.equal( tree.children[ 1 ].children[ 0 ].room, 2 );
} );

test( 'a family of one is a single word', () => {
	const tree = buildFamilyTree( 'G7', families );
	assert.deepEqual( tree, { id: 'G7', room: 0, children: [] } );
} );

test( 'an unknown word is a single word', () => {
	const tree = buildFamilyTree( 'G99999', families );
	assert.deepEqual( tree, { id: 'G99999', room: 0, children: [] } );
} );

test( "a loop back to the family's head doesn't loop the tree", () => {
	const loop = {
		G1: { family: 'G1', roots: [ 'G2' ] },
		G2: { family: 'G1', roots: [ 'G1' ] },
	};
	assert.deepEqual( allIds( buildFamilyTree( 'G1', loop ) ), [ 'G1', 'G2' ] );
} );

test( 'a root missing from the data is passed over for the next', () => {
	const missing = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G9', 'G1' ] },
	};
	assert.deepEqual( ids( buildFamilyTree( 'G1', missing ) ), [ 'G2' ] );
} );

const GAPS = { levelGap: 100, siblingGap: 20 };

const layout = ( family ) =>
	layoutTree( buildFamilyTree( family, families ), GAPS );

test( 'layoutTree puts the head of the family on the ground at 0, 0', () => {
	const [ head ] = layout( 'G1' );
	assert.deepEqual( head, { id: 'G1', depth: 0, parent: null, x: 0, y: 0 } );
} );

test( 'layoutTree grows up one level per step', () => {
	const byId = Object.fromEntries(
		layout( 'G1' ).map( ( node ) => [ node.id, node ] )
	);
	assert.equal( byId.G2.y, -100 );
	assert.equal( byId.G4.y, -100 );
	assert.equal( byId.G10.y, -200 );
	assert.equal( byId.G10.parent, 'G2' );
} );

test( 'layoutTree lists each word after its parent', () => {
	const seen = new Set( [ null ] );
	layout( 'G1' ).forEach( ( { id, parent } ) => {
		assert.ok( seen.has( parent ), id );
		seen.add( id );
	} );
} );

test( 'layoutTree gives every word its own column, a gap apart', () => {
	const xs = layout( 'G1' )
		.map( ( node ) => node.x )
		.sort( ( a, b ) => a - b );
	for ( let i = 1; i < xs.length; i++ ) {
		assert.equal( xs[ i ] - xs[ i - 1 ], 20 );
	}
} );

test( 'layoutTree centres a word over its children', () => {
	const byId = Object.fromEntries(
		layout( 'G1' ).map( ( node ) => [ node.id, node ] )
	);
	assert.equal( ( byId.G3.x + byId.G10.x ) / 2, byId.G2.x );
} );

test( 'layoutTree leaves empty columns beside a word given room', () => {
	const lexicon = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1' ] },
		G4: { family: 'G1', roots: [ 'G1' ] },
		G5: { family: 'G1', roots: [ 'G4' ] },
	};
	const nodes = layoutTree(
		buildFamilyTree( 'G1', lexicon, { G5: 3 } ),
		GAPS
	);
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	// Two empty columns, left of G5.
	assert.equal( byId.G5.x - byId.G4.x, 60 );
	assert.equal( byId.G4.x - byId.G1.x, 20 );
} );

const layoutAll = ( words, lexicon = families ) => {
	const { nodes, edges } = layoutWords( words, lexicon, GAPS );
	return {
		nodes,
		edges: edges.map( ( { id } ) => id ),
		byId: Object.fromEntries( nodes.map( ( node ) => [ node.id, node ] ) ),
		standIns: nodes
			.filter( ( node ) => node.isStandIn )
			.map( ( { id } ) => id ),
	};
};

test( "layoutWords shows a word's family", () => {
	const { nodes, edges } = layoutAll( [ 'G2' ] );
	assert.deepEqual( nodes, layout( 'G1' ) );
	assert.deepEqual( edges.sort(), [ 'G1-G2', 'G1-G4', 'G2-G10', 'G2-G3' ] );
} );

test( 'a root in another family goes straight below the word', () => {
	const { byId, edges, standIns } = layoutAll( [ 'G3' ] );
	assert.deepEqual( standIns, [ 'H5' ] );
	assert.equal( byId.H5.x, byId.G3.x );
	assert.equal( byId.H5.y, byId.G3.y + 100 );
	assert.equal( byId.H5.parent, 'G3' );
	assert.ok( edges.includes( 'H5-G3' ) );
} );

test( 'another root in the family is joined where it is', () => {
	const { standIns, edges } = layoutAll( [ 'G10' ] );
	assert.deepEqual( standIns, [] );
	assert.ok( edges.includes( 'G4-G10' ) );
} );

test( 'every word in the list shows all its roots', () => {
	const { standIns, edges } = layoutAll( [ 'G3', 'G10' ] );
	assert.deepEqual( standIns, [ 'H5' ] );
	assert.ok( edges.includes( 'H5-G3' ) );
	assert.ok( edges.includes( 'G4-G10' ) );
} );

test( 'adding a word in the same family moves nothing', () => {
	const before = layoutAll( [ 'G3' ] );
	const after = layoutAll( [ 'G3', 'G10', 'G1' ] );
	assert.deepEqual( after.nodes, before.nodes );
} );

test( "another word's family stands to the right, without moving any", () => {
	const before = layoutAll( [ 'G2' ] );
	const { byId } = layoutAll( [ 'G2', 'H6' ] );
	before.nodes.forEach( ( node ) => {
		assert.deepEqual( byId[ node.id ], node );
		assert.ok( byId.H5.x > node.x );
		assert.ok( byId.H6.x > node.x );
	} );
	assert.equal( byId.H5.y, 0 );
	assert.equal( byId.H6.y, -100 );
} );

test( 'a root whose family is added is joined there instead', () => {
	const { nodes, edges, standIns } = layoutAll( [ 'G3', 'H5' ] );
	assert.deepEqual( standIns, [] );
	assert.equal( nodes.filter( ( { id } ) => id === 'H5' ).length, 1 );
	assert.ok( edges.includes( 'H5-G3' ) );
	assert.ok( edges.includes( 'H5-H6' ) );
} );

test( 'a root of two words is shown once, joined to both', () => {
	const shared = {
		...families,
		G4: { family: 'G1', roots: [ 'G1', 'H5' ] },
	};
	const { edges, standIns } = layoutAll( [ 'G3', 'G4' ], shared );
	assert.deepEqual( standIns, [ 'H5' ] );
	assert.ok( edges.includes( 'H5-G3' ) );
	assert.ok( edges.includes( 'H5-G4' ) );
} );

test( 'an unknown word stands on its own', () => {
	const { nodes, edges } = layoutAll( [ 'G99999' ] );
	assert.deepEqual(
		nodes.map( ( { id } ) => id ),
		[ 'G99999' ]
	);
	assert.deepEqual( edges, [] );
} );

test( 'nothing lands on anything else, and parents come first', () => {
	const many = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1' ] },
		G3: { family: 'G1', roots: [ 'G1', 'H1', 'H2', 'H3', 'H4' ] },
		H1: { family: 'H1' },
		H2: { family: 'H2' },
		H3: { family: 'H3' },
		H4: { family: 'H4' },
		H5: { family: 'H4', roots: [ 'H4', 'H6', 'H7', 'H8' ] },
		H6: { family: 'H6' },
		H7: { family: 'H7' },
		H8: { family: 'H8' },
	};
	const { nodes } = layoutAll( [ 'G3', 'H5' ], many );
	assert.equal( nodes.length, 11 );
	const places = nodes.map( ( { x, y } ) => `${ x },${ y }` );
	assert.equal( new Set( places ).size, places.length );
	nodes.forEach( ( { x } ) => assert.equal( Math.abs( x % 20 ), 0 ) );
	const seen = new Set( [ null ] );
	nodes.forEach( ( { id, parent } ) => {
		assert.ok( seen.has( parent ), id );
		seen.add( id );
	} );
} );

test( 'roots that are missing, repeated or the word itself are left out', () => {
	const odd = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1', 'G2', 'G9', 'H1', 'H1' ] },
		H1: { family: 'H1' },
	};
	const { edges, standIns } = layoutAll( [ 'G2' ], odd );
	assert.deepEqual( standIns, [ 'H1' ] );
	assert.deepEqual( edges.sort(), [ 'G1-G2', 'H1-G2' ] );
} );

test( 'a word with roots in other families moves to the outside', () => {
	// By number, G13 would be last of G2's branches, right of G2 itself.
	const wide = {
		...families,
		G11: { family: 'G1', roots: [ 'G2' ] },
		G12: { family: 'G1', roots: [ 'G2' ] },
		G13: { family: 'G1', roots: [ 'G2', 'H5' ] },
	};
	const { byId } = layoutAll( [ 'G13' ], wide );
	[ 'G2', 'G3', 'G10', 'G11', 'G12' ].forEach( ( id ) =>
		assert.ok( byId[ id ].x > byId.G13.x, id )
	);
	// Its root from another family is straight below it.
	assert.equal( byId.H5.x, byId.G13.x );
} );

test( 'a word with several roots in other families has room for them', () => {
	const many = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1' ] },
		G3: { family: 'G1', roots: [ 'G1', 'H1', 'H2', 'H3' ] },
		G4: { family: 'G1', roots: [ 'G1' ] },
		H1: { family: 'H1' },
		H2: { family: 'H2' },
		H3: { family: 'H3' },
	};
	const { byId } = layoutAll( [ 'G3' ], many );
	// In the empty columns left of G3, as nothing else is there.
	assert.deepEqual(
		[ 'H1', 'H2', 'H3' ].map( ( id ) => byId[ id ].x - byId.G3.x ),
		[ 0, -20, -40 ]
	);
	assert.ok(
		Object.values( byId ).every(
			( { x, id } ) =>
				[ 'H1', 'H2', 'H3', 'G3' ].includes( id ) || x > byId.G3.x
		)
	);
} );

test( "adding a root's family moves no family that's there already", () => {
	const many = {
		// G3 is G1's only branch, so stands to its right.
		G1: { family: 'G1' },
		G3: { family: 'G1', roots: [ 'G1', 'H1', 'H2' ] },
		H1: { family: 'H1' },
		H2: { family: 'H2' },
		G7: { family: 'G7' },
	};
	const before = layoutAll( [ 'G3', 'G7' ], many );
	// H1's family takes the place of its stand-in below G3.
	const after = layoutAll( [ 'G3', 'G7', 'H1' ], many );
	[ 'G1', 'G3', 'G7' ].forEach( ( id ) =>
		assert.equal( after.byId[ id ].x, before.byId[ id ].x, id )
	);
	assert.ok( after.byId.H1.x > before.byId.G7.x );
} );

test( 'a word with no roots in other families moves nothing', () => {
	assert.deepEqual( layoutAll( [ 'G10' ] ).nodes, layout( 'G1' ) );
} );

test( 'getBranches lists the words with each word as one of their roots', () => {
	const branches = getBranches( {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1' ] },
		G3: { family: 'G1', roots: [ 'G2', 'G1' ] },
		G4: { family: 'G4' },
	} );
	assert.deepEqual( branches.G1, [ 'G2', 'G3' ] );
	assert.deepEqual( branches.G2, [ 'G3' ] );
	assert.equal( branches.G4, undefined );
} );
