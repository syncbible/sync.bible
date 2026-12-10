import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	buildFamilyTree,
	getFamilyOf,
	layoutTree,
	placeOtherRoots,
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

test( 'a family of one is a single word', () => {
	const tree = buildFamilyTree( 'G7', families );
	assert.deepEqual( tree, { id: 'G7', children: [] } );
} );

test( 'an unknown word is a single word', () => {
	const tree = buildFamilyTree( 'G99999', families );
	assert.deepEqual( tree, { id: 'G99999', children: [] } );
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

const otherRoots = ( id, lexicon = families ) => {
	const family = getFamilyOf( id, lexicon );
	const nodes = layoutTree( buildFamilyTree( family, lexicon ), GAPS );
	return {
		byId: Object.fromEntries( nodes.map( ( node ) => [ node.id, node ] ) ),
		others: placeOtherRoots( id, lexicon, nodes, GAPS ),
	};
};

test( 'a root in another family goes straight below the word', () => {
	const { byId, others } = otherRoots( 'G3' );
	assert.deepEqual( others, [
		{ id: 'H5', x: byId.G3.x, y: byId.G3.y + 100, isInTree: false },
	] );
} );

test( 'another root in the family stays where it is', () => {
	const { byId, others } = otherRoots( 'G10' );
	assert.deepEqual( others, [
		{ id: 'G4', x: byId.G4.x, y: byId.G4.y, isInTree: true },
	] );
} );

test( 'a word with no roots but its parent has no other roots', () => {
	assert.deepEqual( otherRoots( 'G1' ).others, [] );
	assert.deepEqual( otherRoots( 'G2' ).others, [] );
	assert.deepEqual( otherRoots( 'G99999' ).others, [] );
} );

test( "several roots in other families don't land on words or each other", () => {
	const many = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1' ] },
		G3: { family: 'G1', roots: [ 'G1', 'H1', 'H2', 'H3', 'H4' ] },
		H1: { family: 'H1' },
		H2: { family: 'H2' },
		H3: { family: 'H3' },
		H4: { family: 'H4' },
	};
	const { byId, others } = otherRoots( 'G3', many );
	assert.deepEqual(
		others.map( ( { id } ) => id ),
		[ 'H1', 'H2', 'H3', 'H4' ]
	);
	// They're level with G1, the word below.
	const row = [ byId.G1, ...others ];
	row.forEach( ( { y } ) => assert.equal( y, 0 ) );
	assert.equal( new Set( row.map( ( { x } ) => x ) ).size, 5 );
	row.forEach( ( { x } ) => assert.equal( Math.abs( x % 20 ), 0 ) );
} );

test( 'roots that are missing, repeated or the word itself are left out', () => {
	const odd = {
		G1: { family: 'G1' },
		G2: { family: 'G1', roots: [ 'G1', 'G2', 'G9', 'H1', 'H1' ] },
		H1: { family: 'H1' },
	};
	assert.deepEqual(
		otherRoots( 'G2', odd ).others.map( ( { id } ) => id ),
		[ 'H1' ]
	);
} );
