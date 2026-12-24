// External
import { useEffect, useRef } from 'react';

// Internal
import { getFollowers, startLiveLayout } from '../lib/map-layout.js';
import { getLayoutParts } from './build-map.js';
import { startLiveDrag, THRESHOLD } from './live-drag.js';

// The longest to spend on getting the other nodes to rest at once when one's
// dropped before they have, in milliseconds.
const SETTLING_TIME = 100;

/**
 * Lets the flat map's nodes be dragged, with the others moving out of the way.
 *
 * @param {Object}   options
 * @param {Object}   options.svgRef    The drawing, whose nodes have a data-node.
 * @param {Object}   options.map       { nodes, edges }.
 * @param {Function} options.drawNodes Draws nodes somewhere else, given a Map of
 *                                     id => { x, y }.
 * @param {Function} options.onDrop    Called with the id of the node that was
 *                                     dragged, where they've all been moved to,
 *                                     the same kind of Map, and whether the
 *                                     others have moved out of the way.
 * @return {Object} Handlers for the drawing, and isDragging, which gives whether
 *                  a node is being moved.
 */
export function useNodeDrag( { svgRef, map, drawNodes, onDrop } ) {
	// The drag under way: { id, pointerId, startX, startY }. Once it's gone far
	// enough to be one, it also has { node, live }: the dragged node as it was,
	// and what moves it.
	const dragRef = useRef( null );
	const ignoreClickRef = useRef( false );

	// The map can change during a drag, such as by going back.
	useEffect(
		() => () => {
			dragRef.current?.live?.stop();
			dragRef.current = null;
		},
		[ map ]
	);

	const onPointerDown = ( event ) => {
		ignoreClickRef.current = false;
		const node = event.target.closest( '[data-node]' );
		if ( node && event.button === 0 && event.isPrimary ) {
			dragRef.current = {
				id: node.getAttribute( 'data-node' ),
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
			};
		}
	};

	const onPointerMove = ( event ) => {
		const drag = dragRef.current;
		if ( drag?.pointerId !== event.pointerId ) {
			return;
		}
		const x = event.clientX - drag.startX;
		const y = event.clientY - drag.startY;
		if ( ! drag.live ) {
			if ( Math.hypot( x, y ) < THRESHOLD ) {
				return;
			}
			svgRef.current.setPointerCapture( event.pointerId );
			drag.node = map.nodes.find( ( { id } ) => id === drag.id );
			drag.live = startLiveDrag(
				startLiveLayout( {
					...getLayoutParts( map.nodes, map.edges ),
					id: drag.id,
					followers: getFollowers( drag.id, map ),
				} ),
				drawNodes
			);
		}
		const scale = svgRef.current.getScreenCTM().a;
		drag.live.moveTo( {
			x: drag.node.x + x / scale,
			y: drag.node.y + y / scale,
		} );
	};

	const onPointerUp = ( event ) => {
		const drag = dragRef.current;
		if ( drag?.pointerId !== event.pointerId ) {
			return;
		}
		dragRef.current = null;
		if ( drag.live ) {
			ignoreClickRef.current = true;
			onDrop(
				drag.id,
				drag.live.finish( SETTLING_TIME ),
				! drag.live.isStill
			);
		}
	};

	const onPointerCancel = () => {
		if ( dragRef.current?.live ) {
			dragRef.current.live.stop();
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
		isDragging: () => !! dragRef.current?.live,
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onPointerCancel,
		onClickCapture,
	};
}
