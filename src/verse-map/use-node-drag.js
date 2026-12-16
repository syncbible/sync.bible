// External
import { useEffect, useRef } from 'react';

// Internal
import { getFollowers } from '../lib/map-layout.js';

// How far the pointer moves, in pixels, before it's a drag and not a click.
const THRESHOLD = 5;
// How freely the other nodes move during a drag, from 0 to 1.
const FREEDOM = 0.3;
// How much of that is left after each frame that the pointer hasn't moved, so
// that they come to rest, and when to stop.
const SLOWING = 0.95;
const LEAST_FREEDOM = 0.01;
// The longest to spend on getting them there at once when it's dropped first,
// in milliseconds.
const SETTLING_TIME = 100;

/**
 * Lets the map's nodes be dragged, with the others moving out of the way.
 *
 * @param {Object}   options
 * @param {Object}   options.svgRef    The drawing, whose nodes have a data-node.
 * @param {Object=}  options.map       { nodes, edges }.
 * @param {Function} options.drawNodes Draws nodes somewhere else, given a Map of
 *                                     id => { x, y }.
 * @param {Function} options.startLayout Called with the id of the node being
 *                                     dragged and its followers' ids. Returns a
 *                                     function like startLiveLayout's.
 * @param {Function} options.onDrop    Called with where the nodes have been
 *                                     moved to, the same kind of Map, whose
 *                                     first is the one that was dragged, and whether
 *                                     the others have moved out of the way.
 * @return {Object} Props for the drawing.
 */
export function useNodeDrag( { svgRef, map, drawNodes, startLayout, onDrop } ) {
	// The drag under way: { id, pointerId, startX, startY, places }, where
	// places is null until it's gone far enough to be one. Then it also has
	// { node, target, layout, freedom, frame }: the dragged node as it was,
	// where it's been dragged to, how to lay out the rest, how freely they move
	// and the next frame.
	const dragRef = useRef( null );
	const ignoreClickRef = useRef( false );

	// The map can change during a drag, such as by going back.
	useEffect(
		() => () => {
			window.cancelAnimationFrame( dragRef.current?.frame );
			dragRef.current = null;
		},
		[ map ]
	);

	const moveOn = ( drag ) => {
		const places = drag.layout( drag.target, drag.freedom );
		drag.freedom *= SLOWING;
		// The dragged one goes first.
		drag.places = new Map( [
			[ drag.id, places.get( drag.id ) ],
			...places,
		] );
	};

	const runFrame = () => {
		const drag = dragRef.current;
		moveOn( drag );
		drawNodes( drag.places );
		drag.frame =
			drag.freedom > LEAST_FREEDOM
				? window.requestAnimationFrame( runFrame )
				: null;
	};

	// Where the nodes would have come to rest, without drawing them on the way.
	const settle = ( drag ) => {
		const end = window.performance.now() + SETTLING_TIME;
		do {
			moveOn( drag );
		} while (
			drag.freedom > LEAST_FREEDOM &&
			window.performance.now() < end
		);
	};

	const start = ( drag ) => {
		const followers = getFollowers( drag.id, map );
		drag.node = map.nodes.find( ( { id } ) => id === drag.id );
		// With less motion, the rest only move once it's dropped.
		drag.isStill = window.matchMedia(
			'(prefers-reduced-motion: reduce)'
		).matches;
		drag.freedom = 0;
		drag.layout = startLayout( drag.id, followers );
	};

	const onPointerDown = ( event ) => {
		ignoreClickRef.current = false;
		const node = event.target.closest( '[data-node]' );
		if ( node && event.button === 0 && event.isPrimary ) {
			dragRef.current = {
				id: node.getAttribute( 'data-node' ),
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				places: null,
			};
		}
	};

	const onPointerMove = ( event ) => {
		const drag = dragRef.current;
		if ( ! drag || drag.pointerId !== event.pointerId ) {
			return;
		}
		const x = event.clientX - drag.startX;
		const y = event.clientY - drag.startY;
		if ( ! drag.places ) {
			if ( Math.hypot( x, y ) < THRESHOLD ) {
				return;
			}
			svgRef.current.setPointerCapture( event.pointerId );
			start( drag );
		}
		const scale = svgRef.current.getScreenCTM().a;
		drag.target = {
			x: drag.node.x + x / scale,
			y: drag.node.y + y / scale,
		};
		if ( drag.isStill ) {
			moveOn( drag );
			drawNodes( drag.places );
			return;
		}
		drag.freedom = FREEDOM;
		// So that it's a drag even if it's dropped before the next frame.
		drag.places = drag.places || new Map();
		drag.frame = drag.frame || window.requestAnimationFrame( runFrame );
	};

	const onPointerUp = ( event ) => {
		const drag = dragRef.current;
		if ( ! drag || drag.pointerId !== event.pointerId ) {
			return;
		}
		if ( drag.places ) {
			window.cancelAnimationFrame( drag.frame );
			settle( drag );
		}
		dragRef.current = null;
		if ( drag.places ) {
			ignoreClickRef.current = true;
			onDrop( drag.places, ! drag.isStill );
		}
	};

	const onPointerCancel = () => {
		if ( dragRef.current?.places ) {
			window.cancelAnimationFrame( dragRef.current.frame );
			drawNodes( new Map() );
		}
		dragRef.current = null;
	};

	// The click that ends a drag doesn't open or close the node.
	const onClickCapture = ( event ) => {
		if ( ignoreClickRef.current ) {
			ignoreClickRef.current = false;
			event.stopPropagation();
		}
	};

	return {
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onPointerCancel,
		onClickCapture,
	};
}
