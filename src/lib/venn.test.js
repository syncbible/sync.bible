import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getDistanceForOverlap,
	getOverlapArea,
	getRegions,
	getVennSets,
	groupDots,
	placeCircles,
	placeDots,
} from './venn.js';

const near = ( actual, expected, within = 1e-6 ) =>
	assert.ok(
		Math.abs( actual - expected ) <= within,
		`${ actual } is not near ${ expected }`
	);
const getDistance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y );
const isIn = ( point, circle ) => getDistance( point, circle ) <= circle.r;

test( 'the area two circles share', () => {
	// Apart, or touching.
	assert.equal( getOverlapArea( 1, 1, 3 ), 0 );
	assert.equal( getOverlapArea( 1, 1, 2 ), 0 );
	// One inside the other.
	near( getOverlapArea( 3, 1, 1 ), Math.PI );
	near( getOverlapArea( 2, 2, 0 ), 4 * Math.PI );
	// Two circles of radius 1, 1 apart.
	near( getOverlapArea( 1, 1, 1 ), ( 2 * Math.PI ) / 3 - Math.sqrt( 3 ) / 2 );
} );

test( 'how far apart two circles are to share an area', () => {
	[
		[ 1, 1, 0.5 ],
		[ 2, 1, 1 ],
		[ 5, 3, 10 ],
	].forEach( ( [ r1, r2, area ] ) =>
		near(
			getOverlapArea( r1, r2, getDistanceForOverlap( r1, r2, area ) ),
			area
		)
	);
	// Nothing shared: touching.
	assert.equal( getDistanceForOverlap( 2, 1, 0 ), 3 );
	// All of the smaller one shared: inside, touching the edge.
	assert.equal( getDistanceForOverlap( 2, 1, Math.PI ), 1 );
} );

test( "each open word's verses are its set", () => {
	const sets = getVennSets(
		[ 'G26', 'G5368' ],
		[
			{ strongs: 'G26', position: 8 },
			{ strongs: 'G26', position: 100 },
			{ strongs: 'G25', position: 3 },
			{ strongs: 'G26', position: 8 },
			{ strongs: 'G5368', position: 100 },
		]
	);
	assert.deepEqual( sets, [
		{ id: 'G26', positions: [ 8, 100 ] },
		{ id: 'G5368', positions: [ 100 ] },
	] );
} );

test( 'each verse is in the area of the sets it belongs to', () => {
	const regions = getRegions( [
		{ positions: [ 1, 2, 3 ] },
		{ positions: [ 2, 3, 4 ] },
		{ positions: [ 3, 5 ] },
	] );
	assert.deepEqual(
		regions.map( ( { sets, positions } ) => [ sets, positions ] ),
		[
			[ [ 0 ], [ 1 ] ],
			[ [ 0, 1 ], [ 2 ] ],
			[ [ 0, 1, 2 ], [ 3 ] ],
			[ [ 1 ], [ 4 ] ],
			[ [ 2 ], [ 5 ] ],
		]
	);
} );

test( "a set's circle has an area as big as how many verses it has", () => {
	const [ circle ] = placeCircles( [ { positions: [ 1, 2, 3, 4 ] } ] );
	near( Math.PI * circle.r ** 2, 4 );
	assert.equal( circle.x, 0 );
	assert.equal( circle.y, 0 );
} );

test( 'two circles share as much area as their sets share verses', () => {
	const circles = placeCircles( [
		{ positions: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 ] },
		{ positions: [ 8, 9, 10, 11, 12 ] },
	] );
	near(
		getOverlapArea(
			circles[ 0 ].r,
			circles[ 1 ].r,
			getDistance( circles[ 0 ], circles[ 1 ] )
		),
		3,
		0.05
	);
} );

test( 'a set inside another is drawn inside it, and sets with nothing in common apart', () => {
	const range = ( from, to ) =>
		Array.from( { length: to - from }, ( item, index ) => from + index );
	const [ big, inside, apart ] = placeCircles( [
		{ positions: range( 0, 100 ) },
		{ positions: range( 10, 30 ) },
		{ positions: range( 200, 250 ) },
	] );
	assert.ok(
		getDistance( big, inside ) + inside.r <= big.r + 1e-3,
		'inside'
	);
	assert.ok( getDistance( big, apart ) >= big.r + apart.r - 1e-3, 'apart' );
	assert.ok(
		getDistance( inside, apart ) >= inside.r + apart.r - 1e-3,
		'apart from the one inside'
	);
} );

test( 'each verse gets a dot of its own, in its area when it can be drawn', () => {
	const sets = [
		{ positions: [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12 ] },
		{ positions: [ 9, 10, 11, 12, 13, 14, 15, 16 ] },
		{ positions: [ 30, 31, 32 ] },
	];
	const circles = placeCircles( sets );
	const dots = placeDots( circles, getRegions( sets ) );
	const positions = [
		...new Set( sets.flatMap( ( { positions: all } ) => all ) ),
	];
	assert.deepEqual(
		[ ...dots.keys() ].sort( ( a, b ) => a - b ),
		positions
	);
	// No two in the same place.
	const places = [ ...dots.values() ].map( ( { x, y } ) => `${ x },${ y }` );
	assert.equal( new Set( places ).size, places.length );
	// Each in the circles of its sets, and out of the others.
	positions.forEach( ( position ) => {
		const dot = dots.get( position );
		sets.forEach( ( set, index ) =>
			assert.equal(
				isIn( dot, circles[ index ] ),
				set.positions.includes( position ),
				`${ position } in set ${ index }`
			)
		);
	} );
} );

test( "a verse whose area can't be drawn still gets a dot", () => {
	// Three sets that each share a verse with the others, but no verse with
	// all three: the circles may not leave room for every area.
	const sets = [
		{ positions: [ 1, 2, 3 ] },
		{ positions: [ 3, 4, 5 ] },
		{ positions: [ 5, 6, 1 ] },
	];
	const dots = placeDots( placeCircles( sets ), getRegions( sets ) );
	assert.equal( dots.size, 6 );
} );

test( 'a verse in three sets is drawn where all three circles meet', () => {
	// As world, perish and only begotten: 149, 84 and 9 verses, sharing 4, 2
	// and 1 in pairs, with one verse, 0, in all three.
	const range = ( from, to ) =>
		Array.from( { length: to - from }, ( item, index ) => from + index );
	const sets = [
		{ positions: range( 0, 149 ) },
		{ positions: [ 0, 1, 2, 3, ...range( 1000, 1080 ) ] },
		{ positions: [ 0, 4, ...range( 2000, 2007 ) ] },
	];
	const circles = placeCircles( sets );
	const dots = placeDots( circles, getRegions( sets ) );
	sets.forEach( ( set, index ) =>
		set.positions.forEach( ( position ) =>
			assert.ok(
				isIn( dots.get( position ), circles[ index ] ),
				`${ position } in set ${ index }`
			)
		)
	);
} );

// Neighbouring verses are one passage.
const getRuns = ( positions ) => {
	const runs = [];
	positions.forEach( ( position ) => {
		const last = runs[ runs.length - 1 ];
		if ( last?.end === position ) {
			last.end = position + 1;
		} else {
			runs.push( { start: position, end: position + 1 } );
		}
	} );
	return runs;
};

test( "a passage's dots are next to each other", () => {
	const sets = [
		{
			positions: [
				10, 11, 12, 13, 14, 40, 41, 42, 43, 70, 71, 72, 100, 101, 102,
				103, 104, 105,
			],
		},
		{ positions: [ 12, 13, 14, 200, 201, 202, 203 ] },
	];
	const circles = placeCircles( sets );
	const regions = getRegions( sets );
	const dots = placeDots( circles, regions, getRuns );
	const passageOf = new Map();
	regions.forEach( ( { positions } ) =>
		getRuns( positions ).forEach( ( run ) => {
			for ( let position = run.start; position < run.end; position++ ) {
				passageOf.set( position, run.start );
			}
		} )
	);
	// Each dot has one of its own passage's dots at least as near as any
	// other's, if its passage has more than one verse.
	dots.forEach( ( dot, position ) => {
		let ownNearest = Infinity;
		let otherNearest = Infinity;
		dots.forEach( ( other, otherPosition ) => {
			if ( otherPosition === position ) {
				return;
			}
			const distance = getDistance( dot, other );
			if (
				passageOf.get( otherPosition ) === passageOf.get( position )
			) {
				ownNearest = Math.min( ownNearest, distance );
			} else {
				otherNearest = Math.min( otherNearest, distance );
			}
		} );
		if ( ownNearest < Infinity ) {
			assert.ok(
				ownNearest <= otherNearest + 1e-9,
				`${ position } is nearer another passage`
			);
		}
	} );
	// And still each in its own area.
	sets.forEach( ( set, index ) =>
		set.positions.forEach( ( position ) =>
			assert.ok(
				isIn( dots.get( position ), circles[ index ] ),
				`${ position } in set ${ index }`
			)
		)
	);
} );

test( "each passage's dots are named together: in the middle, above the highest", () => {
	const dots = new Map( [
		[ 10, { x: 0, y: 4 } ],
		[ 11, { x: 2, y: 2 } ],
		[ 12, { x: 4, y: 3 } ],
		[ 40, { x: 9, y: 9 } ],
	] );
	const regions = [ { sets: [ 0 ], positions: [ 10, 11, 12, 40 ] } ];
	assert.deepEqual( groupDots( dots, regions, getRuns ), [
		{ start: 10, end: 13, x: 2, y: 2 },
		{ start: 40, end: 41, x: 9, y: 9 },
	] );
} );
