// External
import { useCallback, useLayoutEffect, useRef } from 'react';

// Internal
import {
	centreOnStart,
	mixNumbers,
	planMove,
} from '../lib/word-tree-motion.js';
import { stem } from './stem.js';

const DURATION = 600;
// Moving more words than this is too slow to look smooth, so only the view
// moves.
const MAX_MOVING = 1000;

const SVG = 'http://www.w3.org/2000/svg';

// Slow at both ends.
const ease = ( t ) => ( t < 0.5 ? 4 * t ** 3 : 1 - ( 2 - 2 * t ) ** 3 / 2 );

// Calls draw with 0 to 1 over the animation. Returns a function to stop it.
const animate = ( draw ) => {
	if ( window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
		draw( 1 );
		return () => {};
	}
	const start = performance.now();
	let frame;
	const tick = ( now ) => {
		// The first frame's time can be from just before the start.
		const t = Math.min( Math.max( ( now - start ) / DURATION, 0 ), 1 );
		draw( ease( t ) );
		if ( t < 1 ) {
			frame = window.requestAnimationFrame( tick );
		}
	};
	frame = window.requestAnimationFrame( tick );
	return () => window.cancelAnimationFrame( frame );
};

const elementsById = ( svg, attribute ) =>
	new Map(
		[ ...svg.querySelectorAll( `[${ attribute }]` ) ].map( ( element ) => [
			element.getAttribute( attribute ),
			element,
		] )
	);

// Copies of the words that have left the tree, and their stems, to fade out.
const copyLeavers = ( nodes, edges, edgesClass ) => {
	const copies = ( elements ) =>
		[ ...elements.values() ]
			.filter( ( element ) => ! element.isConnected )
			.map( ( element ) => {
				const copy = element.cloneNode( true );
				// So it can't be tabbed to.
				copy.removeAttribute( 'href' );
				return copy;
			} );
	const gone = new Map(
		[ ...edges ].filter( ( [ id ] ) => ! nodes.get( id )?.isConnected )
	);
	const stems = document.createElementNS( SVG, 'g' );
	stems.setAttribute( 'class', edgesClass );
	stems.append( ...copies( gone ) );
	return [ stems, ...copies( nodes ) ];
};

/**
 * Animates the word tree from one layout to the next, along with the view.
 *
 * The words are moved by changing the page directly, as rendering them all
 * with React for every frame would be too slow. React renders each one where
 * it ends up.
 *
 * @param {Object}   options
 * @param {Object}   options.svgRef     The drawing, whose words have a
 *                                      data-node and stems a data-edge.
 * @param {Object}   options.groundRef  The group holding the ground.
 * @param {Object}   options.leaversRef An empty group to fade words out in.
 * @param {string}   options.edgesClass Class for the group holding the stems.
 * @param {Object}   options.layout     The tree's nodes, byId and bounds.
 * @param {number[]} options.viewBox    The view, or null before there is one.
 * @param {Function} options.setViewBox
 * @return {Object} { glideTo, stopGliding } to move the view.
 */
export function useTreeMotion( {
	svgRef,
	groundRef,
	leaversRef,
	edgesClass,
	layout,
	viewBox,
	setViewBox,
} ) {
	const viewBoxRef = useRef( viewBox );
	const stopGlidingRef = useRef( () => {} );
	const stopMovingRef = useRef( () => {} );
	// What was last drawn.
	const startRef = useRef( null );
	const shownRef = useRef( new Map() );
	const groundYRef = useRef( 0 );
	const nodesRef = useRef( new Map() );
	const edgesRef = useRef( new Map() );

	useLayoutEffect( () => {
		viewBoxRef.current = viewBox;
	}, [ viewBox ] );

	const stopGliding = useCallback( () => stopGlidingRef.current(), [] );

	const glideTo = useCallback(
		( to, from = viewBoxRef.current ) => {
			stopGlidingRef.current();
			stopGlidingRef.current = animate( ( amount ) =>
				setViewBox( mixNumbers( from, to, amount ) )
			);
		},
		[ setViewBox ]
	);

	useLayoutEffect( () => {
		const svg = svgRef.current;
		if ( ! layout || ! svg ) {
			return;
		}
		stopMovingRef.current();
		stopMovingRef.current = () => {};

		const shown = shownRef.current;
		const start = layout.nodes[ 0 ].id;
		const oldStart = startRef.current;
		const oldNodes = nodesRef.current;
		const oldEdges = edgesRef.current;
		startRef.current = start;
		nodesRef.current = elementsById( svg, 'data-node' );
		edgesRef.current = elementsById( svg, 'data-edge' );

		// A word picked from the tree, rather than typed in.
		const isPicked = start !== oldStart && shown.has( start );
		const { offset, from } = planMove( layout.nodes, shown );
		const fromGroundY = groundYRef.current - offset.y;
		const newcomers = new Set(
			layout.nodes
				.map( ( node ) => node.id )
				.filter( ( id ) => ! shown.has( id ) )
		);
		const isSmall = layout.nodes.length + shown.size <= MAX_MOVING;

		const draw = ( amount ) => {
			const done = amount === 1;
			shown.clear();
			layout.nodes.forEach( ( node ) => {
				const { x, y } = from.get( node.id );
				const at = {
					x: x + ( node.x - x ) * amount,
					y: y + ( node.y - y ) * amount,
				};
				shown.set( node.id, at );
				const opacity =
					newcomers.has( node.id ) && ! done ? amount : '';
				const element = nodesRef.current.get( node.id );
				element.setAttribute(
					'transform',
					`translate(${ at.x },${ at.y })`
				);
				element.style.opacity = opacity;
				const edge = edgesRef.current.get( node.id );
				if ( edge ) {
					edge.setAttribute(
						'd',
						stem( shown.get( node.parent ), at )
					);
					edge.style.opacity = opacity;
				}
			} );
			groundYRef.current = fromGroundY * ( 1 - amount );
			groundRef.current.setAttribute(
				'transform',
				`translate(0,${ groundYRef.current })`
			);
			leaversRef.current.style.opacity = 1 - amount;
			svg.toggleAttribute( 'data-moving', ! done );
			if ( done ) {
				leaversRef.current.replaceChildren();
			}
		};

		if ( ! oldStart ) {
			// The first tree.
			draw( 1 );
			setViewBox( layout.bounds );
			return;
		}

		if ( isSmall ) {
			leaversRef.current.replaceChildren(
				...copyLeavers( oldNodes, oldEdges, edgesClass )
			);
			leaversRef.current.setAttribute(
				'transform',
				`translate(${ -offset.x },${ -offset.y })`
			);
			draw( 0 );
			stopMovingRef.current = animate( draw );
		} else {
			draw( 1 );
		}

		// A word picked from the tree is centred at the same zoom. Any other
		// change is fitted in.
		const [ x, y, width, height ] = viewBoxRef.current;
		const view = [ x - offset.x, y - offset.y, width, height ];
		setViewBox( view );
		glideTo( isPicked ? centreOnStart( view ) : layout.bounds, view );
	}, [
		layout,
		svgRef,
		groundRef,
		leaversRef,
		edgesClass,
		setViewBox,
		glideTo,
	] );

	useLayoutEffect(
		() => () => {
			stopGlidingRef.current();
			stopMovingRef.current();
		},
		[]
	);

	return { glideTo, stopGliding };
}
