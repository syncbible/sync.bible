import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	countCrossings,
	getFollowers,
	layoutMap,
	startLiveLayout,
} from './map-layout.js';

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

test( 'getFollowers takes closed nodes that are joined to nothing else, even ones dragged earlier', () => {
	assert.deepEqual( getFollowers( 'A', followMap ), [ 'a1', 'a2' ] );
} );

test( 'getFollowers takes nothing along with a closed node', () => {
	assert.deepEqual( getFollowers( 'a1', followMap ), [] );
	assert.deepEqual( getFollowers( 'shared', followMap ), [] );
} );

test( 'layoutMap brings the rest along when a busy node has been moved', () => {
	const { nodes, edges } = heap();
	const before = place( nodes, edges );
	const after = place(
		before.map( ( node ) =>
			node.id === 'A'
				? { ...node, x: node.x + 900, y: node.y - 700, isFixed: true }
				: node
		),
		edges
	);
	const find = ( wanted ) => after.find( ( { id } ) => id === wanted );
	const distance = ( a, b ) =>
		Math.hypot( find( a ).x - find( b ).x, find( a ).y - find( b ).y );
	after
		.filter( ( { id } ) => id.startsWith( 'a' ) )
		.forEach( ( { id } ) => assert.ok( distance( 'A', id ) < 350, id ) );
	// The other busy one comes after it too, as they're joined.
	assert.ok( distance( 'A', 'B' ) < 900 );
	assert.equal( countOverlaps( after ), 0 );
	assert.equal( countCrossings( after, edges ), 0 );
} );

// Drag a node of the heap, once laid out, in a straight line over some frames,
// then hold it there.
const dragLive = ( id, moveX, moveY, changes = {} ) => {
	const { nodes, edges } = heap();
	const before = place( nodes, edges ).map( ( node ) => ( {
		...node,
		isFixed: node.id === id,
		...changes[ node.id ],
	} ) );
	const dragged = before.find( ( node ) => node.id === id );
	const followers = edges
		.filter( ( [ from, to ] ) => from === id && to.startsWith( 'a' ) )
		.map( ( [ , to ] ) => to );
	const step = startLiveLayout( { nodes: before, edges, id, followers } );
	const frames = [];
	for ( let frame = 1; frame <= 150; frame++ ) {
		const amount = Math.min( 1, frame / 30 );
		const places = step(
			{
				x: dragged.x + moveX * amount,
				y: dragged.y + moveY * amount,
			},
			frame <= 30 ? 0.3 : 0.3 * 0.95 ** ( frame - 30 )
		);
		frames.push(
			nodes.map( ( node ) => ( { ...node, ...places.get( node.id ) } ) )
		);
	}
	return { before, frames, dragged };
};

const findIn = ( nodes, id ) => nodes.find( ( node ) => node.id === id );
const getDistance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y );

test( 'a live layout keeps the dragged node where it is dragged to', () => {
	const { frames, dragged } = dragLive( 'A', 300, 120 );
	const { x, y } = findIn( frames.at( -1 ), 'A' );
	assert.ok( Math.abs( x - dragged.x - 300 ) < 0.001 );
	assert.ok( Math.abs( y - dragged.y - 120 ) < 0.001 );
} );

test( 'a live layout moves the others out of the way, and then settles', () => {
	const { nodes, edges } = heap();
	const laidOut = place( nodes, edges );
	const a = findIn( laidOut, 'a0' );
	const b = findIn( laidOut, 'b0' );
	// Right on top of another.
	const { frames } = dragLive( 'a0', b.x - a.x, b.y - a.y );
	assert.equal( countOverlaps( frames.at( -1 ) ), 0 );
	frames
		.at( -1 )
		.forEach( ( node, index ) =>
			assert.ok( getDistance( node, frames.at( -2 )[ index ] ) < 0.5 )
		);
} );

test( 'a live layout brings along what is only joined to the dragged node', () => {
	const { frames } = dragLive( 'A', 900, -700 );
	frames.forEach( ( nodes ) =>
		nodes
			.filter( ( { id } ) => id.startsWith( 'a' ) )
			.forEach( ( node ) =>
				assert.ok( getDistance( node, findIn( nodes, 'A' ) ) < 400 )
			)
	);
} );

test( "a live layout doesn't move nodes that are fixed", () => {
	const { before, frames } = dragLive( 'A', 300, 120, {
		B: { isFixed: true },
	} );
	assert.equal(
		getDistance( findIn( before, 'B' ), findIn( frames.at( -1 ), 'B' ) ),
		0
	);
} );

test( 'a live layout only moves the dragged node and its followers when the rest are held still', () => {
	const { nodes, edges } = heap();
	const step = startLiveLayout( {
		nodes,
		edges,
		id: 'A',
		followers: [ 'a0' ],
	} );
	const places = step( { x: nodes[ 0 ].x + 50, y: nodes[ 0 ].y }, 0 );
	const moved = nodes.filter(
		( { id, x, y } ) => places.get( id ).x !== x || places.get( id ).y !== y
	);
	assert.deepEqual(
		moved.map( ( { id } ) => id ),
		[ 'A', 'a0' ]
	);
} );

test( 'a live layout moves the others smoothly', () => {
	const { before, frames } = dragLive( 'A', 300, 120 );
	[ before, ...frames ].slice( 1 ).forEach( ( nodes, index ) => {
		const last = index ? frames[ index - 1 ] : before;
		nodes
			// The ones that go with it keep up with the pointer instead.
			.filter( ( { id } ) => /^[Bbs]/.test( id ) )
			.forEach( ( node ) =>
				assert.ok( getDistance( node, findIn( last, node.id ) ) < 30 )
			);
	} );
} );

test( 'layoutMap hardly moves nodes that a live layout has spaced out', () => {
	const { edges } = heap();
	const { frames } = dragLive( 'A', 300, 120 );
	const nodes = frames.at( -1 );
	const places = layoutMap( { nodes, edges, isSpacedOut: true } );
	const after = nodes.map( ( node ) => ( {
		...node,
		...places.get( node.id ),
	} ) );
	const distances = nodes
		.map( ( node, index ) => getDistance( node, after[ index ] ) )
		.sort( ( a, b ) => a - b );
	assert.ok( distances[ Math.floor( nodes.length / 2 ) ] < 2 );
	assert.equal( countOverlaps( after ), 0 );
	assert.equal( countCrossings( after, edges ), 0 );
} );

test( "layoutMap doesn't send groups that aren't joined far apart", () => {
	const nodes = [];
	const edges = [];
	[ 'A', 'B', 'C' ].forEach( ( hub, index ) => {
		nodes.push( at( hub, index * 300, 0 ) );
		for ( let i = 0; i < 20; i++ ) {
			const angle = ( i / 20 ) * 2 * Math.PI;
			nodes.push(
				at(
					`${ hub }${ i }`,
					index * 300 + 120 * Math.cos( angle ),
					120 * Math.sin( angle )
				)
			);
			edges.push( [ hub, `${ hub }${ i }` ] );
		}
	} );
	const after = place( nodes, edges );
	const getGap = ( one, other ) =>
		Math.min(
			...after
				.filter( ( { id } ) => id.startsWith( one ) )
				.flatMap( ( a ) =>
					after
						.filter( ( { id } ) => id.startsWith( other ) )
						.map( ( b ) => getDistance( a, b ) )
				)
		);
	assert.ok( getGap( 'A', 'B' ) < 260, String( getGap( 'A', 'B' ) ) );
	assert.ok( getGap( 'B', 'C' ) < 260, String( getGap( 'B', 'C' ) ) );
	assert.equal( countOverlaps( after ), 0 );
	assert.equal( countCrossings( after, edges ), 0 );
} );
