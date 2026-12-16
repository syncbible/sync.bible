import { test } from 'node:test';
import assert from 'node:assert/strict';

import { countCrossings, getFollowers, layoutMap } from './map-layout.js';

const ROOM = { width: 60, top: -10, bottom: 30 };
const at = ( id, x, y, rest = {} ) => ( { id, x, y, ...ROOM, ...rest } );

const place = ( nodes, edges ) => {
	const places = layoutMap( { nodes, edges } );
	return nodes.map( ( node ) => ( { ...node, ...places.get( node.id ) } ) );
};

const countOverlaps = ( nodes ) =>
	nodes.reduce(
		( total, a, index ) =>
			total +
			nodes
				.slice( index + 1 )
				.filter(
					( b ) =>
						Math.abs( a.x - b.x ) < 60 && Math.abs( a.y - b.y ) < 40
				).length,
		0
	);

// Two busy nodes, joined through s1 and s2, each with leaves of its own. They
// all start in a heap.
const heap = () => {
	const ids = [ 'A', 'B', 's1', 's2' ];
	const edges = [
		[ 'A', 's1' ],
		[ 'B', 's1' ],
		[ 'A', 's2' ],
		[ 'B', 's2' ],
	];
	for ( let i = 0; i < 12; i++ ) {
		ids.push( `a${ i }`, `b${ i }` );
		edges.push( [ 'A', `a${ i }` ], [ 'B', `b${ i }` ] );
	}
	const nodes = ids.map( ( id, index ) =>
		at( id, ( index * 37 ) % 90, ( index * 53 ) % 70 )
	);
	return { nodes, edges };
};

test( 'countCrossings counts lines that cross, but not ones that meet', () => {
	const square = [
		at( 'a', 0, 0 ),
		at( 'b', 100, 100 ),
		at( 'c', 0, 100 ),
		at( 'd', 100, 0 ),
	];
	assert.equal(
		countCrossings( square, [
			[ 'a', 'b' ],
			[ 'c', 'd' ],
		] ),
		1
	);
	assert.equal(
		countCrossings( square, [
			[ 'a', 'b' ],
			[ 'a', 'c' ],
			[ 'b', 'd' ],
		] ),
		0
	);
} );

test( "layoutMap leaves no lines crossing when they don't have to", () => {
	const { nodes, edges } = heap();
	assert.equal( countCrossings( place( nodes, edges ), edges ), 0 );
} );

test( "layoutMap doesn't put nodes on top of each other", () => {
	const { nodes, edges } = heap();
	assert.equal( countOverlaps( place( nodes, edges ) ), 0 );
} );

test( "layoutMap doesn't move nodes that are fixed, even if they overlap", () => {
	const { nodes, edges } = heap();
	const fixed = nodes.map( ( node ) =>
		[ 'A', 's1', 'b3' ].includes( node.id )
			? { ...node, x: 5, y: 5, isFixed: true }
			: node
	);
	place( fixed, edges )
		.filter( ( { isFixed } ) => isFixed )
		.forEach( ( { x, y } ) => assert.deepEqual( [ x, y ], [ 5, 5 ] ) );
} );

const followMap = {
	nodes: [
		{ id: 'A', isOpen: true },
		{ id: 'B', isOpen: true },
		{ id: 'shared', isOpen: false },
		{ id: 'a1', isOpen: false },
		{ id: 'a2', isOpen: false, isPlaced: true },
		{ id: 'b1', isOpen: false },
	],
	edges: [
		{ ends: [ 'A', 'shared' ] },
		{ ends: [ 'B', 'shared' ] },
		{ ends: [ 'a1', 'A' ] },
		{ ends: [ 'A', 'a2' ] },
		{ ends: [ 'B', 'b1' ] },
	],
};

test( "getFollowers takes closed nodes that are joined to nothing else and haven't been placed", () => {
	assert.deepEqual( getFollowers( 'A', followMap ), [ 'a1' ] );
} );

test( 'getFollowers takes nothing along with a closed node', () => {
	assert.deepEqual( getFollowers( 'a1', followMap ), [] );
	assert.deepEqual( getFollowers( 'shared', followMap ), [] );
} );
