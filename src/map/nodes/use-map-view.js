// External
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Internal
import {
	getView,
	getViewBox,
	getWheelZoom,
	KEY_ZOOMS,
	moveView,
	zoomView,
} from '../lib/map-view.js';
import { THRESHOLD } from './live-drag.js';

// How far an arrow key moves the map, in pixels.
const KEY_MOVE = 60;
// The way the map goes, so that the arrow is the way the reader looks.
const KEY_MOVES = {
	ArrowLeft: [ KEY_MOVE, 0 ],
	ArrowRight: [ -KEY_MOVE, 0 ],
	ArrowUp: [ 0, KEY_MOVE ],
	ArrowDown: [ 0, -KEY_MOVE ],
};
const MIDDLE = { x: 0, y: 0 };

/**
 * Lets the flat map be moved by dragging it, and zoomed by scrolling or
 * pinching, as the one in 3D is turned and zoomed.
 *
 * @param {Object} options
 * @param {Object} options.svgRef   The drawing, which fills the space there is.
 * @param {Object} options.map      { nodes, latest }, where latest is the id of
 *                                  the node to show, if any.
 * @param {Object} options.bounds   The map's area: { left, top, width, height }.
 * @param {Object} options.nodeDrag From useNodeDrag.
 * @return {Object} Props for the drawing.
 */
export function useMapView( { svgRef, map, bounds, nodeDrag } ) {
	// { size, view, map }, where map is the one the view was made for, or null
	// until the drawing has been measured.
	const [ shown, setShown ] = useState( null );
	// Where each finger, or the mouse, is: pointerId => { x, y }.
	const pointersRef = useRef( new Map() );
	// The map being dragged: { pointerId, startX, startY, isMoving }.
	const dragRef = useRef( null );
	const ignoreClickRef = useRef( false );

	const target = map.nodes.find( ( { id } ) => id === map.latest );

	// Before it's drawn, so that the change is animated from how it was to how
	// it's going to be.
	let current = shown;
	if ( shown && shown.map !== map ) {
		current = {
			...shown,
			map,
			view: getView( { ...shown, bounds, target } ),
		};
		setShown( current );
	}

	const changeView = ( change ) =>
		setShown( ( now ) => now && { ...now, view: change( now ) } );

	const moveBy = ( x, y ) =>
		changeView( ( { view } ) => moveView( view, x, y, bounds ) );

	// Point is on the page, or the middle of the drawing if there's none.
	const zoomBy = ( amount, point ) => {
		const box = svgRef.current.getBoundingClientRect();
		const fromMiddle = point
			? {
					x: point.x - box.left - box.width / 2,
					y: point.y - box.top - box.height / 2,
			  }
			: MIDDLE;
		changeView( ( { view, size } ) =>
			zoomView( view, amount, fromMiddle, { bounds, size } )
		);
	};

	useLayoutEffect( () => {
		const svg = svgRef.current;
		const measure = () => {
			const { width, height } = svg.getBoundingClientRect();
			if ( ! width || ! height ) {
				return;
			}
			const size = { width, height };
			setShown( ( now ) => ( {
				map,
				size,
				view: getView( {
					view: now?.view,
					bounds,
					size,
					target: now ? null : target,
				} ),
			} ) );
		};
		if ( ! shown ) {
			measure();
		}
		const observer = new window.ResizeObserver( measure );
		observer.observe( svg );
		return () => observer.disconnect();
		// Only when the map changes, as the bounds and target do with it.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ map ] );

	useEffect( () => {
		const svg = svgRef.current;
		// React's own can't stop the page from zooming.
		const onWheel = ( event ) => {
			event.preventDefault();
			// The node would come away from the pointer.
			if ( ! nodeDrag.isDragging() ) {
				zoomBy( getWheelZoom( event ), {
					x: event.clientX,
					y: event.clientY,
				} );
			}
		};
		svg.addEventListener( 'wheel', onWheel, { passive: false } );
		return () => svg.removeEventListener( 'wheel', onWheel );
	} );

	// Between two fingers: how far apart they are, and the middle.
	const getPinch = () => {
		const [ a, b ] = [ ...pointersRef.current.values() ];
		return {
			spread: Math.hypot( a.x - b.x, a.y - b.y ) || 1,
			x: ( a.x + b.x ) / 2,
			y: ( a.y + b.y ) / 2,
		};
	};

	const onPointerDown = ( event ) => {
		if ( event.button !== 0 ) {
			return;
		}
		const pointers = pointersRef.current;
		if ( event.isPrimary ) {
			ignoreClickRef.current = false;
			pointers.clear();
		}
		pointers.set( event.pointerId, {
			x: event.clientX,
			y: event.clientY,
		} );
		if ( pointers.size === 1 ) {
			dragRef.current = event.target.closest( '[data-node]' )
				? null
				: {
						pointerId: event.pointerId,
						startX: event.clientX,
						startY: event.clientY,
						isMoving: false,
				  };
			nodeDrag.onPointerDown( event );
		} else if ( ! nodeDrag.isDragging() ) {
			// A second finger makes it a pinch, unless a node's being moved.
			dragRef.current = null;
			nodeDrag.onPointerCancel();
			ignoreClickRef.current = true;
		}
	};

	const onPointerMove = ( event ) => {
		const pointers = pointersRef.current;
		const last = pointers.get( event.pointerId );
		if ( ! last ) {
			return;
		}
		// It was let go outside the drawing.
		if ( ! event.buttons ) {
			onPointerCancel( event );
			return;
		}
		const isPinch = pointers.size === 2 && ! nodeDrag.isDragging();
		const before = isPinch ? getPinch() : null;
		const point = { x: event.clientX, y: event.clientY };
		pointers.set( event.pointerId, point );
		if ( isPinch ) {
			const after = getPinch();
			moveBy( after.x - before.x, after.y - before.y );
			zoomBy( after.spread / before.spread, after );
			return;
		}
		const drag = dragRef.current;
		if ( drag?.pointerId !== event.pointerId ) {
			nodeDrag.onPointerMove( event );
			return;
		}
		let [ x, y ] = [ point.x - last.x, point.y - last.y ];
		if ( ! drag.isMoving ) {
			[ x, y ] = [ point.x - drag.startX, point.y - drag.startY ];
			if ( Math.hypot( x, y ) < THRESHOLD ) {
				return;
			}
			svgRef.current.setPointerCapture( event.pointerId );
			drag.isMoving = true;
		}
		moveBy( x, y );
	};

	const forget = ( event ) => {
		pointersRef.current.delete( event.pointerId );
		if ( dragRef.current?.pointerId === event.pointerId ) {
			dragRef.current = null;
		}
	};

	const onPointerUp = ( event ) => {
		forget( event );
		nodeDrag.onPointerUp( event );
	};

	const onPointerCancel = ( event ) => {
		forget( event );
		nodeDrag.onPointerCancel( event );
	};

	const onClickCapture = ( event ) => {
		// A key press is a click too, but has no pointer.
		if ( ignoreClickRef.current && event.detail ) {
			ignoreClickRef.current = false;
			event.stopPropagation();
			return;
		}
		nodeDrag.onClickCapture( event );
	};

	const onKeyDown = ( event ) => {
		if ( event.metaKey || event.ctrlKey || event.altKey ) {
			return;
		}
		if ( KEY_MOVES[ event.key ] ) {
			event.preventDefault();
			moveBy( ...KEY_MOVES[ event.key ] );
		} else if ( KEY_ZOOMS[ event.key ] ) {
			event.preventDefault();
			zoomBy( KEY_ZOOMS[ event.key ] );
		}
	};

	// Tabbing to a node that's out of view shows it.
	const onFocus = ( event ) => {
		if (
			event.target === svgRef.current ||
			! event.target.matches( ':focus-visible' )
		) {
			return;
		}
		const box = svgRef.current.getBoundingClientRect();
		const node = event.target.getBoundingClientRect();
		if (
			node.left < box.left ||
			node.right > box.right ||
			node.top < box.top ||
			node.bottom > box.bottom
		) {
			moveBy(
				( box.left + box.right - node.left - node.right ) / 2,
				( box.top + box.bottom - node.top - node.bottom ) / 2
			);
		}
	};

	return {
		viewBox: current
			? getViewBox( current.view, current.size )
			: `${ bounds.left } ${ bounds.top } ${ bounds.width } ${ bounds.height }`,
		onPointerDown,
		onPointerMove,
		onPointerUp,
		onPointerCancel,
		onClickCapture,
		onKeyDown,
		onFocus,
	};
}
