import { test } from 'node:test';
import assert from 'node:assert/strict';

import { GAP, placeWords } from './layout.js';

const getNodes = ( count ) =>
	Array.from( { length: count }, ( _, index ) => ( {
		id: `w${ index }`,
		width: 40 + ( index % 5 ) * 20,
		height: 24,
	} ) );
// Groups of ten, each in a ring.
const getLinks = ( count ) =>
	Array.from( { length: count }, ( _, index ) => ( {
		a: `w${ index }`,
		b: `w${
			index % 10 === 9 ? index - 9 : index + 1
		}`,
	} ) );

test( 'no words overlap', () => {
	const nodes = getNodes( 150 );
	const places = placeWords( nodes, getLinks( 150 ) );
	assert.equal( places.size, 150 );
	nodes.forEach( ( one, index ) =>
		nodes.slice( index + 1 ).forEach( ( two ) => {
			const a = places.get( one.id );
			const b = places.get( two.id );
			assert.ok(
				Math.abs( a.x - b.x ) >= ( one.width + two.width ) / 2 + GAP - 1 ||
					Math.abs( a.y - b.y ) >=
						( one.height + two.height ) / 2 + GAP - 1,
				`${ one.id } and ${ two.id } overlap`
			);
		} )
	);
} );

test( 'linked words are nearer than others', () => {
	const nodes = getNodes( 60 );
	const links = getLinks( 60 );
	const places = placeWords( nodes, links );
	const getDistance = ( a, b ) =>
		Math.hypot(
			places.get( a ).x - places.get( b ).x,
			places.get( a ).y - places.get( b ).y
		);
	const getMean = ( list ) =>
		list.reduce( ( sum, item ) => sum + item, 0 ) / list.length;
	const all = nodes.flatMap( ( one, index ) =>
		nodes.slice( index + 1 ).map( ( two ) => getDistance( one.id, two.id ) )
	);
	assert.ok(
		getMean( links.map( ( { a, b } ) => getDistance( a, b ) ) ) <
			getMean( all ) / 2
	);
} );

test( 'the same words always go in the same places', () => {
	const nodes = getNodes( 30 );
	assert.deepEqual(
		placeWords( nodes, getLinks( 30 ) ),
		placeWords( nodes, getLinks( 30 ) )
	);
	assert.equal( placeWords( [], [] ).size, 0 );
	assert.equal( placeWords( getNodes( 1 ), [] ).size, 1 );
} );

test( "groups that aren't linked stay close enough to see together", () => {
	const places = [ ...placeWords( getNodes( 150 ), getLinks( 150 ) ).values() ];
	[ 'x', 'y' ].forEach( ( side ) => {
		const all = places.map( ( place ) => place[ side ] );
		const length = Math.max( ...all ) - Math.min( ...all );
		assert.ok( length < 2000, `${ side }: ${ Math.round( length ) }` );
	} );
} );
