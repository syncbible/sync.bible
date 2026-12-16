// External
import PropTypes from 'prop-types';
import { useEffect, useLayoutEffect, useRef } from 'react';

// Internal
import {
	faceNode,
	getFrame,
	layoutMap3d,
	moveInView,
	project,
	startLiveLayout3d,
	turn,
} from '../lib/map-3d.js';
import { getFollowers } from '../lib/map-layout.js';
import { mixNumbers } from '../lib/word-tree-motion.js';
import { animate } from '../word-tree/use-tree-motion.js';
import styles from './styles.module.scss';

// A little to one side, so that it doesn't look flat.
const START = { yaw: -0.5, pitch: 0.35, zoom: 1 };
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 8;
// How much each pixel scrolled enlarges the map, and each key press.
const WHEEL_SPEED = 0.0015;
// Browsers send much smaller amounts when it's a pinch on a trackpad.
const PINCH_SPEED = 0.01;
const KEY_ZOOM = 1.2;
// How far an arrow key turns the map, as if it was dragged that many pixels.
const KEY_TURN = 30;
// Labels don't get as large or small as the map does, so that they can be read
// and zooming in spreads them out.
const MIN_NODE_SCALE = 0.5;
const MAX_NODE_SCALE = 1.3;
// How faint things are at the back.
const FAINTEST = 0.2;

// How far the pointer moves, in pixels, before it's a drag and not a click.
const THRESHOLD = 5;
// As in the flat map: how freely the other nodes move during a drag, how much of
// that is left after each frame that the pointer hasn't moved, and when to stop.
const FREEDOM = 0.3;
const SLOWING = 0.95;
const LEAST_FREEDOM = 0.01;

const KEY_TURNS = {
	ArrowLeft: [ -KEY_TURN, 0 ],
	ArrowRight: [ KEY_TURN, 0 ],
	ArrowUp: [ 0, -KEY_TURN ],
	ArrowDown: [ 0, KEY_TURN ],
};
const KEY_ZOOMS = { '+': KEY_ZOOM, '=': KEY_ZOOM, '-': 1 / KEY_ZOOM };

const limit = ( value, least, most ) =>
	Math.max( least, Math.min( most, value ) );

const getVisibility = ( depth ) =>
	FAINTEST + ( 1 - FAINTEST ) * limit( ( depth + 1 ) / 1.6, 0, 1 );

const elementsBy = ( element, attribute ) =>
	new Map(
		[ ...element.querySelectorAll( `[${ attribute }]` ) ].map( ( item ) => [
			item.getAttribute( attribute ),
			item,
		] )
	);

const mixPlaces = ( a, b, amount ) => {
	const [ x, y, z ] = mixNumbers(
		[ a.x, a.y, a.z ],
		[ b.x, b.y, b.z ],
		amount
	);
	return { x, y, z };
};

/**
 * The verse map in three dimensions, which can be turned by dragging it. Each
 * node is a drawing of its own, so that the nearer ones can go in front.
 *
 * React renders what there is, and this puts it in place, as rendering it all
 * for every frame would be too slow.
 *
 * @param {Object}   props
 * @param {Object}   props.map        { nodes, edges, from, latest }. The nodes'
 *                                    places are for the flat map.
 * @param {Function} props.getRoom    Gets a node's { width, top, bottom }.
 * @param {Function} props.getColour  Gets a line's colour.
 * @param {Function} props.renderNode Renders a node, in the middle of its
 *                                    drawing.
 */
export default function Map3d( { map, getRoom, getColour, renderNode } ) {
	const canvasRef = useRef( null );
	// What's on screen: { places, camera, elements, newIds, amount }, where
	// newIds are fading in and amount is how far they've got.
	const shownRef = useRef( null );
	// Where it's going to be, which is the same once nothing's moving.
	const endRef = useRef( null );
	const stopRef = useRef( () => {} );
	// The last node dragged, which stays where it was put.
	const placedRef = useRef( null );
	const oldNodesRef = useRef( null );
	const pointersRef = useRef( new Map() );
	const dragRef = useRef( null );
	const ignoreClickRef = useRef( false );

	const draw = () => {
		const { places, camera, elements, newIds, amount } = shownRef.current;
		const getFade = ( ...ids ) =>
			ids.some( ( id ) => newIds.has( id ) ) ? amount : 1;
		const points = new Map();
		places.forEach( ( place, id ) => {
			const point = project( place, camera );
			points.set( id, point );
			const { style } = elements.nodes.get( id );
			const scale = limit( point.scale, MIN_NODE_SCALE, MAX_NODE_SCALE );
			style.transform = `translate(${ point.x }px,${ point.y }px) scale(${ scale })`;
			style.zIndex = Math.round( 1000 * ( point.depth + 5 ) );
			style.opacity = getVisibility( point.depth ) * getFade( id );
		} );
		map.edges.forEach( ( { id, ends } ) => {
			const [ from, to ] = ends.map( ( end ) => points.get( end ) );
			const opacity =
				getVisibility( ( from.depth + to.depth ) / 2 ) *
				getFade( ...ends );
			const line = elements.lines.get( id );
			line.setAttribute( 'x1', from.x );
			line.setAttribute( 'y1', from.y );
			line.setAttribute( 'x2', to.x );
			line.setAttribute( 'y2', to.y );
			line.style.opacity = opacity;
			const count = elements.counts.get( id );
			if ( count ) {
				count.setAttribute( 'x', ( from.x + to.x ) / 2 );
				count.setAttribute( 'y', ( from.y + to.y ) / 2 );
				count.style.opacity = opacity;
			}
		} );
	};

	// Show the map turned or enlarged, even if it's on its way somewhere else.
	const changeCamera = ( change ) => {
		finish();
		const camera = change( shownRef.current.camera );
		shownRef.current.camera = camera;
		endRef.current.camera = camera;
		draw();
	};

	// Go straight to where things are gliding to.
	const finish = () => {
		stopRef.current();
		stopRef.current = () => {};
		Object.assign( shownRef.current, endRef.current, { amount: 1 } );
	};

	const glideTo = ( end ) => {
		stopRef.current();
		const start = { ...shownRef.current };
		endRef.current = end;
		stopRef.current = animate( ( amount ) => {
			const mix = ( key ) =>
				mixNumbers(
					[ start.camera[ key ] ],
					[ end.camera[ key ] ],
					amount
				)[ 0 ];
			Object.assign( shownRef.current, {
				amount,
				places: new Map(
					[ ...end.places ].map( ( [ id, place ] ) => [
						id,
						mixPlaces( start.places.get( id ), place, amount ),
					] )
				),
				camera: {
					...shownRef.current.camera,
					yaw: mix( 'yaw' ),
					pitch: mix( 'pitch' ),
					zoom: mix( 'zoom' ),
					radius: mix( 'radius' ),
					centre: mixPlaces(
						start.camera.centre,
						end.camera.centre,
						amount
					),
				},
			} );
			draw();
		} );
	};

	const getEdges = () => map.edges.map( ( { ends } ) => ends );

	const arrange = ( places ) =>
		layoutMap3d( {
			nodes: map.nodes.map( ( { id } ) => ( {
				id,
				...places.get( id ),
				isFixed: id === placedRef.current && places.has( id ),
			} ) ),
			edges: getEdges(),
		} );

	useLayoutEffect( () => {
		const canvas = canvasRef.current;
		const old = shownRef.current;
		const { nodes, from, latest } = map;
		dragRef.current = null;
		const isSame = oldNodesRef.current === nodes;
		oldNodesRef.current = nodes;

		const before = old ? endRef.current.places : new Map();
		const places = isSame && old ? before : arrange( before );
		const size = {
			width: canvas.clientWidth,
			height: canvas.clientHeight,
		};
		let camera = {
			...( old ? endRef.current.camera : START ),
			...( isSame && old ? {} : getFrame( places ) ),
			...size,
		};
		const target = places.get( latest );
		// Turn to what's just been opened if it's at the back, and to what's
		// been asked for anyway.
		if (
			old &&
			target &&
			( isSame || project( target, camera ).depth < 0 )
		) {
			camera = faceNode( target, camera );
		}

		// It starts as the flat map, then new nodes come out of the one that was
		// clicked.
		const getStart = ( { id, x, y } ) => {
			if ( ! old ) {
				return { x, y, z: 0 };
			}
			return (
				old.places.get( id ) ||
				old.places.get( from ) ||
				places.get( id )
			);
		};
		const starts = new Map(
			nodes.map( ( node ) => [ node.id, getStart( node ) ] )
		);
		shownRef.current = {
			places: starts,
			camera: old
				? { ...old.camera, ...size }
				: { ...camera, ...getFrame( starts ), yaw: 0, pitch: 0 },
			elements: {
				nodes: elementsBy( canvas, 'data-drawing' ),
				lines: elementsBy( canvas, 'data-line' ),
				counts: elementsBy( canvas, 'data-count' ),
			},
			newIds: new Set(
				old
					? nodes
							.filter( ( { id } ) => ! old.places.has( id ) )
							.map( ( { id } ) => id )
					: []
			),
			amount: 0,
		};
		draw();
		glideTo( { places, camera } );
		// Here and not in an effect of its own, which would stop the next map's
		// as well.
		return () => {
			stopRef.current();
			window.cancelAnimationFrame( dragRef.current?.frame );
		};
		// Only when the map changes.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ map ] );

	useEffect( () => {
		const canvas = canvasRef.current;
		const observer = new window.ResizeObserver( () => {
			const size = {
				width: canvas.clientWidth,
				height: canvas.clientHeight,
			};
			Object.assign( shownRef.current.camera, size );
			Object.assign( endRef.current.camera, size );
			draw();
		} );
		observer.observe( canvas );

		// React's own can't stop the page from zooming.
		const onWheel = ( event ) => {
			event.preventDefault();
			// Some mice count in lines rather than pixels.
			const pixels = event.deltaY * ( event.deltaMode ? 16 : 1 );
			const speed = event.ctrlKey ? PINCH_SPEED : WHEEL_SPEED;
			zoomBy( Math.exp( -pixels * speed ) );
		};
		canvas.addEventListener( 'wheel', onWheel, { passive: false } );
		return () => {
			observer.disconnect();
			canvas.removeEventListener( 'wheel', onWheel );
		};
	} );

	const zoomBy = ( amount ) =>
		changeCamera( ( camera ) => ( {
			...camera,
			zoom: limit( camera.zoom * amount, MIN_ZOOM, MAX_ZOOM ),
		} ) );

	const moveOn = ( drag ) => {
		shownRef.current.places = drag.layout( drag.target, drag.freedom );
		drag.freedom *= SLOWING;
	};

	const runFrame = () => {
		const drag = dragRef.current;
		moveOn( drag );
		draw();
		drag.frame =
			drag.freedom > LEAST_FREEDOM
				? window.requestAnimationFrame( runFrame )
				: null;
	};

	const startDrag = ( drag ) => {
		finish();
		const { places } = shownRef.current;
		drag.isMoving = true;
		drag.target = places.get( drag.id );
		drag.freedom = 0;
		// With less motion, the rest only move once it's dropped.
		drag.isStill = window.matchMedia(
			'(prefers-reduced-motion: reduce)'
		).matches;
		drag.layout = startLiveLayout3d( {
			nodes: map.nodes.map( ( { id } ) => ( {
				id,
				...places.get( id ),
			} ) ),
			edges: getEdges(),
			id: drag.id,
			followers: getFollowers( drag.id, map ),
		} );
	};

	const endDrag = ( drag ) => {
		window.cancelAnimationFrame( drag.frame );
		placedRef.current = drag.id;
		// Nothing new to fade in.
		shownRef.current.newIds = new Set();
		const places = arrange( shownRef.current.places );
		glideTo( {
			places,
			camera: { ...shownRef.current.camera, ...getFrame( places ) },
		} );
	};

	const getSpread = () => {
		const [ a, b ] = [ ...pointersRef.current.values() ];
		return Math.hypot( a.x - b.x, a.y - b.y ) || 1;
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
			dragRef.current = {
				// None when it's the map that's dragged.
				id: event.target
					.closest( '[data-node]' )
					?.getAttribute( 'data-node' ),
				pointerId: event.pointerId,
				startX: event.clientX,
				startY: event.clientY,
				isMoving: false,
			};
		} else if ( dragRef.current && ! dragRef.current.layout ) {
			// A second finger makes it a pinch, unless a node's being moved.
			dragRef.current = null;
			ignoreClickRef.current = true;
		}
	};

	const onPointerMove = ( event ) => {
		const pointers = pointersRef.current;
		const last = pointers.get( event.pointerId );
		if ( ! last ) {
			return;
		}
		const spread = pointers.size === 2 ? getSpread() : null;
		const point = { x: event.clientX, y: event.clientY };
		pointers.set( event.pointerId, point );
		const drag = dragRef.current;
		if ( ! drag ) {
			if ( spread ) {
				zoomBy( getSpread() / spread );
			}
			return;
		}
		if ( drag.pointerId !== event.pointerId ) {
			return;
		}
		let [ x, y ] = [ point.x - last.x, point.y - last.y ];
		if ( ! drag.isMoving ) {
			[ x, y ] = [ point.x - drag.startX, point.y - drag.startY ];
			if ( Math.hypot( x, y ) < THRESHOLD ) {
				return;
			}
			canvasRef.current.setPointerCapture( event.pointerId );
			drag.isMoving = true;
			if ( drag.id ) {
				startDrag( drag );
			}
		}
		if ( ! drag.id ) {
			changeCamera( ( camera ) => turn( camera, x, y ) );
			return;
		}
		drag.target = moveInView( drag.target, x, y, shownRef.current.camera );
		if ( drag.isStill ) {
			moveOn( drag );
			draw();
			return;
		}
		drag.freedom = FREEDOM;
		drag.frame = drag.frame || window.requestAnimationFrame( runFrame );
	};

	const onPointerEnd = ( event ) => {
		pointersRef.current.delete( event.pointerId );
		const drag = dragRef.current;
		if ( drag?.pointerId !== event.pointerId ) {
			return;
		}
		dragRef.current = null;
		if ( drag.isMoving ) {
			// The click that ends a drag doesn't open or close the node.
			ignoreClickRef.current = true;
			if ( drag.id ) {
				moveOn( drag );
				endDrag( drag );
			}
		}
	};

	const onClickCapture = ( event ) => {
		// A key press is a click too, but has no pointer.
		if ( ignoreClickRef.current && event.detail ) {
			ignoreClickRef.current = false;
			event.stopPropagation();
		}
	};

	const onKeyDown = ( event ) => {
		if ( event.metaKey || event.ctrlKey || event.altKey ) {
			return;
		}
		if ( KEY_TURNS[ event.key ] ) {
			event.preventDefault();
			changeCamera( ( camera ) =>
				turn( camera, ...KEY_TURNS[ event.key ] )
			);
		} else if ( KEY_ZOOMS[ event.key ] ) {
			event.preventDefault();
			zoomBy( KEY_ZOOMS[ event.key ] );
		}
	};

	return (
		<div
			ref={ canvasRef }
			className={ styles.globe }
			role="group"
			aria-label="Map in 3D. Arrow keys turn it, plus and minus zoom."
			// It's turned with the keyboard.
			tabIndex={ 0 }
			onPointerDown={ onPointerDown }
			onPointerMove={ onPointerMove }
			onPointerUp={ onPointerEnd }
			onPointerCancel={ onPointerEnd }
			onClickCapture={ onClickCapture }
			onKeyDown={ onKeyDown }
		>
			<svg className={ styles.globeLines }>
				<g className={ styles.edges }>
					{ map.edges.map( ( edge ) => (
						<line
							key={ edge.id }
							data-line={ edge.id }
							stroke={ getColour( edge ) }
						/>
					) ) }
				</g>
				{ map.edges
					.filter( ( { count } ) => count > 1 )
					.map( ( { id, count } ) => (
						<text
							key={ id }
							data-count={ id }
							className={ styles.count }
							textAnchor="middle"
							dominantBaseline="central"
						>
							×{ count }
						</text>
					) ) }
			</svg>
			{ map.nodes.map( ( flatNode ) => {
				// Labels all go below, as there's no above when it's turned.
				const node = { ...flatNode, x: 0, y: 0, isAbove: false };
				const room = getRoom( node );
				// Room for the circle's outline, and the gaps around letters.
				const width = room.width + 20;
				const top = room.top - 4;
				const height = room.bottom + 8 - top;
				return (
					<svg
						key={ node.id }
						data-drawing={ node.id }
						className={ styles.globeNode }
						width={ width }
						height={ height }
						viewBox={ `${
							-width / 2
						} ${ top } ${ width } ${ height }` }
						style={ {
							left: -width / 2,
							top,
							transformOrigin: `${ width / 2 }px ${ -top }px`,
						} }
					>
						{ renderNode( node ) }
					</svg>
				);
			} ) }
		</div>
	);
}

Map3d.propTypes = {
	map: PropTypes.shape( {
		nodes: PropTypes.array.isRequired,
		edges: PropTypes.array.isRequired,
		from: PropTypes.string,
		latest: PropTypes.string,
	} ).isRequired,
	getRoom: PropTypes.func.isRequired,
	getColour: PropTypes.func.isRequired,
	renderNode: PropTypes.func.isRequired,
};
