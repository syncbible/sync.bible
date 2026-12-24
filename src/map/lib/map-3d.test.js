import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	faceNode,
	getFrame,
	layoutMap3d,
	moveInView,
	project,
	startLiveLayout3d,
	turn,
} from './map-3d.js';

const star = ( hub, count ) => ( {
	nodes: [
		{ id: hub },
		...Array.from( { length: count }, ( _, i ) => ( {
			id: `${ hub }${ i }`,
		} ) ),
	],
	edges: Array.from( { length: count }, ( _, i ) => [
		hub,
		`${ hub }${ i }`,
	] ),
} );

const join = ( ...maps ) => ( {
	nodes: maps.flatMap( ( { nodes } ) => nodes ),
	edges: maps.flatMap( ( { edges } ) => edges ),
} );

const getDistance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y, a.z - b.z );

const getLeastDistance = ( places ) => {
	const all = [ ...places.values() ];
	return Math.min(
		...all.flatMap( ( a, i ) =>
			all.slice( i + 1 ).map( ( b ) => getDistance( a, b ) )
		)
	);
};

const isNear = ( actual, expected, message ) =>
	assert.ok(
		Math.abs( actual - expected ) < 1e-6,
		`${ message || '' } ${ actual } is not ${ expected }`
	);

test( 'layoutMap3d spreads nodes all round what they are joined to', () => {
	const places = layoutMap3d( star( 'A', 40 ) );
	const hub = places.get( 'A' );
	[ 'x', 'y', 'z' ].forEach( ( axis ) => {
		const offsets = [ ...places.values() ].map(
			( place ) => place[ axis ] - hub[ axis ]
		);
		assert.ok( Math.min( ...offsets ) < -80, axis );
		assert.ok( Math.max( ...offsets ) > 80, axis );
	} );
	assert.ok( getLeastDistance( places ) > 50 );
} );

test( 'layoutMap3d is the same each time', () => {
	const map = star( 'A', 12 );
	assert.deepEqual( layoutMap3d( map ), layoutMap3d( map ) );
} );

test( 'layoutMap3d keeps busy nodes apart, and what they share between them', () => {
	const map = join( star( 'A', 30 ), star( 'B', 30 ) );
	map.nodes.push( { id: 'shared' } );
	map.edges.push( [ 'A', 'shared' ], [ 'B', 'shared' ] );
	const places = layoutMap3d( map );
	const [ a, b, shared ] = [ 'A', 'B', 'shared' ].map( ( id ) =>
		places.get( id )
	);
	assert.ok( getDistance( a, b ) > 200 );
	assert.ok( getDistance( a, shared ) < getDistance( a, b ) );
	assert.ok( getDistance( b, shared ) < getDistance( a, b ) );
	assert.ok( getLeastDistance( places ) > 40 );
} );

test( "layoutMap3d puts maps that aren't joined beside each other", () => {
	const places = layoutMap3d( join( star( 'A', 20 ), star( 'B', 20 ) ) );
	const distance = getDistance( places.get( 'A' ), places.get( 'B' ) );
	assert.ok( distance > 200 && distance < 900, String( distance ) );
} );

test( 'layoutMap3d starts from where nodes were, and leaves a fixed one there', () => {
	const before = layoutMap3d( star( 'A', 10 ) );
	const { nodes, edges } = star( 'A', 14 );
	const after = layoutMap3d( {
		nodes: nodes.map( ( { id } ) => ( {
			id,
			...before.get( id ),
			isFixed: id === 'A3',
		} ) ),
		edges,
	} );
	assert.equal( after.size, 15 );
	assert.deepEqual( after.get( 'A3' ), before.get( 'A3' ) );
	before.forEach( ( place, id ) =>
		assert.ok( getDistance( place, after.get( id ) ) < 150, id )
	);
} );

test( 'layoutMap3d copes with nothing, and with one node', () => {
	assert.equal( layoutMap3d( { nodes: [], edges: [] } ).size, 0 );
	assert.deepEqual(
		layoutMap3d( { nodes: [ { id: 'A' } ], edges: [] } ),
		new Map( [ [ 'A', { x: 0, y: 0, z: 0 } ] ] )
	);
} );

test( 'startLiveLayout3d keeps the node where it is dragged, with its followers', () => {
	const { nodes, edges } = star( 'A', 12 );
	const before = layoutMap3d( { nodes, edges } );
	const move = startLiveLayout3d( {
		nodes: nodes.map( ( { id } ) => ( { id, ...before.get( id ) } ) ),
		edges,
		id: 'A',
		followers: [ 'A1' ],
	} );
	const target = { x: 100, y: 20, z: -30 };
	const still = move( target, 0 );
	assert.deepEqual( still.get( 'A' ), target );
	isNear(
		still.get( 'A1' ).x - before.get( 'A1' ).x,
		100 - before.get( 'A' ).x
	);
	assert.deepEqual( still.get( 'A2' ), before.get( 'A2' ) );
	const moved = move( target, 0.3 );
	assert.deepEqual( moved.get( 'A' ), target );
	assert.notDeepEqual( moved.get( 'A2' ), before.get( 'A2' ) );
} );

const camera = {
	yaw: 0.4,
	pitch: -0.3,
	zoom: 1.5,
	centre: { x: 10, y: 20, z: 30 },
	radius: 200,
	width: 800,
	height: 600,
};

test( 'project puts the centre in the middle, and nearer nodes larger', () => {
	const middle = project( camera.centre, camera );
	isNear( middle.x, 400 );
	isNear( middle.y, 300 );
	const straight = { ...camera, yaw: 0, pitch: 0 };
	const near = project( { x: 10, y: 20, z: 130 }, straight );
	const far = project( { x: 10, y: 20, z: -70 }, straight );
	assert.ok( near.scale > far.scale );
	assert.ok( near.depth > far.depth );
} );

test( 'everything fits on the screen until it is zoomed', () => {
	const places = layoutMap3d( star( 'A', 40 ) );
	const whole = { ...camera, ...getFrame( places ), zoom: 1 };
	places.forEach( ( place ) => {
		const { x, y } = project( place, whole );
		assert.ok( x > 0 && x < 800 && y > 0 && y < 600 );
	} );
} );

test( 'turn brings the front along with the pointer, and never tips over', () => {
	const straight = { ...camera, yaw: 0, pitch: 0 };
	const front = { x: 10, y: 20, z: 130 };
	const { x, y } = project( front, turn( straight, 50, 30 ) );
	assert.ok( x > 400 && y > 300 );
	const { pitch } = turn( straight, 0, 100000 );
	assert.ok( pitch < Math.PI / 2 );
} );

test( 'moveInView moves a node as far as the pointer, at the same depth', () => {
	const place = { x: 90, y: -40, z: 60 };
	const before = project( place, camera );
	const after = project( moveInView( place, 37, -21, camera ), camera );
	isNear( after.x - before.x, 37 );
	isNear( after.y - before.y, -21 );
	isNear( after.depth, before.depth );
} );

test( 'faceNode turns a node to the front, the short way round', () => {
	const place = { x: -90, y: 10, z: -60 };
	const facing = faceNode( place, { ...camera, yaw: 13 } );
	const { x, y, depth } = project( place, facing );
	isNear( x, 400 );
	isNear( y, 300 );
	assert.ok( depth > 0 );
	assert.ok( Math.abs( facing.yaw - 13 ) <= Math.PI );
} );

test( "layoutMap3d spreads a busy node's own all round it, even beside other busy ones", () => {
	const map = join( star( 'A', 40 ), star( 'B', 40 ), star( 'C', 20 ) );
	map.edges.push( [ 'C', 'A' ], [ 'C', 'B' ], [ 'A', 'B1' ] );
	const places = layoutMap3d( map );
	const getLean = ( hub, count ) => {
		const centre = places.get( hub );
		const sum = { x: 0, y: 0, z: 0 };
		for ( let i = 2; i < count; i++ ) {
			const place = places.get( `${ hub }${ i }` );
			const distance = getDistance( place, centre );
			[ 'x', 'y', 'z' ].forEach( ( axis ) => {
				sum[ axis ] += ( place[ axis ] - centre[ axis ] ) / distance;
			} );
		}
		// From 0 when they're all round it to 1 when they're all on one side.
		return Math.hypot( sum.x, sum.y, sum.z ) / ( count - 2 );
	};
	[
		[ 'A', 40 ],
		[ 'B', 40 ],
		[ 'C', 20 ],
	].forEach( ( [ hub, count ] ) =>
		assert.ok(
			getLean( hub, count ) < 0.35,
			`${ hub } leans ${ getLean( hub, count ) }`
		)
	);
	assert.ok( getLeastDistance( places ) > 50 );
} );

test( 'faceNode never tips over, even for a node straight above', () => {
	const { x, y, z } = camera.centre;
	const facing = faceNode( { x, y: y - 100, z }, camera );
	assert.ok( Math.abs( facing.pitch ) < Math.PI / 2 );
	assert.equal( facing.yaw, camera.yaw );
} );
