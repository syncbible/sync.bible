// External
import { useCallback, useLayoutEffect, useRef } from 'react';

// Internal
import {
	centreOn,
	mixNumbers,
	openingView,
	planMove,
} from '../lib/word-tree-motion.js';
import { blendId, stem } from './stem.js';

const DURATION = 600;
// Moving more words than this is too slow to look smooth, so only the view
// moves.
const MAX_MOVING = 1000;

// Any smaller than this, at 1.5 units to a pixel, and labels are hard to read.
const MAX_SCALE = 1.5;

const SVG = 'http://www.w3.org/2000/svg';

// Slow at both ends.
const ease = ( t ) => ( t < 0.5 ? 4 * t ** 3 : 1 - ( 2 - 2 * t ) ** 3 / 2 );

// Calls draw with 0 to 1 over the animation. Returns a function to stop it.
export const animate = ( draw ) => {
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

export const elementsById = ( svg, attribute ) =>
	new Map(
		[ ...svg.querySelectorAll( `[${ attribute }]` ) ].map( ( element ) => [
			element.getAttribute( attribute ),
			element,
		] )
	);

// Copies of the words and stems that have gone, to fade out.
const copyLeavers = ( nodes, edges, edgesClass ) => {
	const copies = ( elements ) =>
		[ ...elements.values() ]
			.filter( ( element ) => ! element.isConnected )
			.map( ( element ) => {
				const copy = element.cloneNode( true );
				// So it can't be tabbed to.
				copy.removeAttribute( 'href' );
				// So it isn't found in place of the word itself, if it comes
				// back before it has faded.
				copy.removeAttribute( 'data-node' );
				copy.removeAttribute( 'data-edge' );
				return copy;
			} );
	const stems = document.createElementNS( SVG, 'g' );
	stems.setAttribute( 'class', edgesClass );
	stems.append( ...copies( edges ) );
	return [ stems, ...copies( nodes ) ];
};

/**
 * Animates the word tree as the words in it change, along with the view.
 *
 * The words are moved by changing the page directly, as rendering them all
 * with React for every frame would be too slow. React renders each one where
 * it ends up.
 *
 * @param {Object}   options
 * @param {Object}   options.svgRef     The drawing, whose words have a
 *                                      data-node and stems a data-edge.
 * @param {Object}   options.leaversRef An empty group to fade words out in.
 * @param {string}   options.edgesClass Class for the group holding the stems.
 * @param {Object}   options.layout     The tree's nodes, edges, byId and
 *                                      bounds.
 * @param {string}   options.strongs    The word to centre.
 * @param {number[]} options.viewBox    The view, or null before there is one.
 * @param {Function} options.setViewBox
 * @return {Object} { glideTo, stopGliding } to move the view.
 */
export function useTreeMotion( {
	svgRef,
	leaversRef,
	edgesClass,
	layout,
	strongs,
	viewBox,
	setViewBox,
} ) {
	const viewBoxRef = useRef( viewBox );
	const stopGlidingRef = useRef( () => {} );
	const stopMovingRef = useRef( () => {} );
	// What was last drawn.
	const shownRef = useRef( new Map() );
	const strongsRef = useRef( null );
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
			// With no tree, the next one is drawn afresh, not grown from this.
			shownRef.current.clear();
			strongsRef.current = null;
			nodesRef.current = new Map();
			edgesRef.current = new Map();
			return;
		}
		const shown = shownRef.current;
		const oldStrongs = strongsRef.current;
		const oldNodes = nodesRef.current;
		const oldEdges = edgesRef.current;
		strongsRef.current = strongs;
		nodesRef.current = elementsById( svg, 'data-node' );
		edgesRef.current = elementsById( svg, 'data-edge' );

		const isFirst = ! oldStrongs;
		const isPicked = shown.has( strongs );
		const from = planMove( layout.nodes, shown );
		const newcomers = new Set(
			layout.nodes
				.map( ( node ) => node.id )
				.filter( ( id ) => ! shown.has( id ) )
		);
		const hasMoved = ( { id, x, y } ) =>
			newcomers.has( id ) ||
			shown.get( id ).x !== x ||
			shown.get( id ).y !== y;
		const hasChanged =
			layout.nodes.some( hasMoved ) ||
			[ ...shown.keys() ].some( ( id ) => ! layout.byId[ id ] );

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
				const element = nodesRef.current.get( node.id );
				element.setAttribute(
					'transform',
					`translate(${ at.x },${ at.y })`
				);
				element.style.opacity =
					newcomers.has( node.id ) && ! done ? amount : '';
			} );
			layout.edges.forEach( ( { id, root, word } ) => {
				const edge = edgesRef.current.get( id );
				edge.setAttribute(
					'd',
					stem( shown.get( root ), shown.get( word ) )
				);
				// Its blend of colours goes with it.
				const blend = document.getElementById( blendId( id ) );
				blend.setAttribute( 'y1', shown.get( root ).y );
				blend.setAttribute( 'y2', shown.get( word ).y );
				edge.style.opacity = oldEdges.has( id ) || done ? '' : amount;
			} );
			leaversRef.current.style.opacity = 1 - amount;
			svg.toggleAttribute( 'data-moving', ! done );
			if ( done ) {
				leaversRef.current.replaceChildren();
			}
		};

		if ( isFirst ) {
			draw( 1 );
			setViewBox(
				openingView(
					layout.bounds,
					layout.byId[ strongs ],
					svg.getBoundingClientRect(),
					MAX_SCALE
				)
			);
			return;
		}

		// A word picked from the tree is centred at the same zoom, as is the
		// current word if it's been moved.
		if (
			strongs !== oldStrongs ||
			( isPicked && hasMoved( layout.byId[ strongs ] ) )
		) {
			glideTo(
				isPicked
					? centreOn( layout.byId[ strongs ], viewBoxRef.current )
					: openingView(
							layout.bounds,
							layout.byId[ strongs ],
							svg.getBoundingClientRect(),
							MAX_SCALE
					  )
			);
		}

		if ( ! hasChanged ) {
			// A move under way would go on drawing lines that may have gone,
			// so it ends where it was going.
			if ( svg.hasAttribute( 'data-moving' ) ) {
				stopMovingRef.current();
				draw( 1 );
			}
			return;
		}
		stopMovingRef.current();
		if ( oldNodes.size + layout.nodes.length <= MAX_MOVING ) {
			leaversRef.current.replaceChildren(
				...copyLeavers( oldNodes, oldEdges, edgesClass )
			);
			draw( 0 );
			stopMovingRef.current = animate( draw );
		} else {
			draw( 1 );
		}
	}, [
		layout,
		strongs,
		svgRef,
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
