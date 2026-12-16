// External
import { useEffect, useRef } from 'react';

// Internal
import { getFollowers } from '../lib/map-layout.js';

// How far the pointer moves, in pixels, before it's a drag and not a click.
const THRESHOLD = 5;

/**
 * Lets the map's nodes be dragged.
 *
 * @param {Object}   options
 * @param {Object}   options.svgRef    The drawing, whose nodes have a data-node.
 * @param {Object=}  options.map       { nodes, edges }.
 * @param {Function} options.drawNodes Draws nodes somewhere else, given a Map of
 *                                     id => { x, y }.
 * @param {Function} options.onDrop    Called with where the nodes have been
 *                                     moved to, the same kind of Map, whose
 *                                     first is the one that was dragged.
 * @return {Object} Props for the drawing.
 */
export function useNodeDrag( { svgRef, map, drawNodes, onDrop } ) {
	// The drag under way: { id, pointerId, startX, startY, places }, where
	// places is null until it's gone far enough to be one.
	const dragRef = useRef( null );
	const ignoreClickRef = useRef( false );

	// The map can change during a drag, such as by going back.
	useEffect( () => {
		dragRef.current = null;
	}, [ map ] );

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
			drag.moving = [ drag.id, ...getFollowers( drag.id, map ) ].map(
				( id ) => map.nodes.find( ( node ) => node.id === id )
			);
		}
		const scale = svgRef.current.getScreenCTM().a;
		drag.places = new Map(
			drag.moving.map( ( node ) => [
				node.id,
				{ x: node.x + x / scale, y: node.y + y / scale },
			] )
		);
		drawNodes( drag.places );
	};

	const onPointerUp = ( event ) => {
		const drag = dragRef.current;
		if ( ! drag || drag.pointerId !== event.pointerId ) {
			return;
		}
		dragRef.current = null;
		if ( drag.places ) {
			ignoreClickRef.current = true;
			onDrop( drag.places );
		}
	};

	const onPointerCancel = () => {
		if ( dragRef.current?.places ) {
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
