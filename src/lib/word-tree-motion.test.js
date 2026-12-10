import { test } from 'node:test';
import assert from 'node:assert/strict';

import { centreOnStart, mixNumbers, planMove } from './word-tree-motion.js';

// What layoutTree gives for a tree grown from G2, shallowest first.
const nodes = [
	{ id: 'G2', parent: null, x: 0, y: 0 },
	{ id: 'G1', parent: 'G2', x: -110, y: 150 },
	{ id: 'G10', parent: 'G2', x: 110, y: -150 },
	{ id: 'G11', parent: 'G10', x: 220, y: -300 },
];

test( 'centreOnStart centres the start without changing the zoom', () => {
	assert.deepEqual(
		centreOnStart( [ 1000, -700, 800, 600 ] ),
		[ -400, -300, 800, 600 ]
	);
} );

test( 'planMove leaves the clicked word where it was on screen', () => {
	const shown = new Map( [
		[ 'G1', { x: 0, y: 0 } ],
		[ 'G2', { x: 330, y: -150 } ],
	] );
	const { offset, from } = planMove( nodes, shown );
	// Everything, the view included, shifts by the same amount.
	assert.deepEqual( offset, { x: 330, y: -150 } );
	assert.deepEqual( from.get( 'G2' ), { x: 0, y: 0 } );
	assert.deepEqual( from.get( 'G1' ), { x: -330, y: 150 } );
} );

test( 'planMove grows new words out of the word they hang from', () => {
	const shown = new Map( [
		[ 'G1', { x: 0, y: 0 } ],
		[ 'G2', { x: 330, y: -150 } ],
	] );
	const { from } = planMove( nodes, shown );
	assert.deepEqual( from.get( 'G10' ), { x: 0, y: 0 } );
	// G11 hangs from G10, which is new too.
	assert.deepEqual( from.get( 'G11' ), { x: 0, y: 0 } );
} );

test( 'planMove grows an unrelated tree out of its start', () => {
	const { offset, from } = planMove(
		nodes,
		new Map( [ [ 'H7', { x: 50, y: 50 } ] ] )
	);
	assert.deepEqual( offset, { x: 0, y: 0 } );
	nodes.forEach( ( node ) =>
		assert.deepEqual( from.get( node.id ), { x: 0, y: 0 } )
	);
} );

test( 'mixNumbers goes from one list of numbers to another', () => {
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 0 ), [ 0, 10 ] );
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 0.5 ), [ 50, 20 ] );
	assert.deepEqual( mixNumbers( [ 0, 10 ], [ 100, 30 ], 1 ), [ 100, 30 ] );
} );
