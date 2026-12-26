import { test } from 'node:test';
import assert from 'node:assert/strict';

import { HEIGHT, placeVerses, WIDTH } from './layout.js';

const link = ( from, to ) => ( { from, to } );
const build = ( count, getLink ) => {
	let places = new Map();
	const ids = [];
	const links = [];
	for ( let index = 0; index < count; index++ ) {
		ids.push( `v${ index }` );
		if ( index ) {
			links.push( link( getLink( index ), `v${ index }` ) );
		}
		places = placeVerses( ids, links, places );
	}
	return places;
};
const assertApart = ( places ) => {
	const all = [ ...places ];
	all.forEach( ( [ a, one ], index ) =>
		all.slice( index + 1 ).forEach( ( [ b, two ] ) =>
			assert.ok(
				Math.abs( one.x - two.x ) >= WIDTH ||
					Math.abs( one.y - two.y ) >= HEIGHT,
				`${ a } and ${ b } overlap`
			)
		)
	);
};

test( 'every verse has a place, and none overlap', () => {
	const star = build( 25, () => 'v0' );
	assert.equal( star.size, 25 );
	assertApart( star );
	assertApart( build( 25, ( index ) => `v${ index - 1 }` ) );
} );

test( 'verses with no links have places too', () => {
	assertApart( placeVerses( [ 'a', 'b', 'c' ], [], new Map() ) );
	assert.equal( placeVerses( [], [], new Map() ).size, 0 );
} );

test( 'the same map always has the same shape', () => {
	const getLink = ( index ) => `v${ Math.floor( index / 2 ) }`;
	assert.deepEqual( build( 12, getLink ), build( 12, getLink ) );
} );

test( 'a new verse goes near the one it is linked to', () => {
	const before = build( 10, ( index ) => `v${ index - 1 }` );
	const ids = [ ...before.keys(), 'new' ];
	const links = ids
		.slice( 1, -1 )
		.map( ( id, index ) => link( `v${ index }`, id ) );
	const after = placeVerses( ids, [ ...links, link( 'v0', 'new' ) ], before );
	const distanceTo = ( id ) =>
		Math.hypot(
			after.get( id ).x - after.get( 'new' ).x,
			after.get( id ).y - after.get( 'new' ).y
		);
	assert.ok( distanceTo( 'v0' ) < distanceTo( 'v9' ) );
} );

test( 'a removed verse loses its place', () => {
	const before = build( 3, () => 'v0' );
	assert.deepEqual(
		[ ...placeVerses( [ 'v0', 'v2' ], [], before ).keys() ],
		[ 'v0', 'v2' ]
	);
} );
