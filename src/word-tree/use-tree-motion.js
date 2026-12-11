// External
import { useCallback, useLayoutEffect, useRef } from 'react';

// Internal
import { centreOn, mixNumbers, openingView } from '../lib/word-tree-motion.js';
import { stem } from './stem.js';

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

// Copies of the last tree's words and stems, to fade out.
const copyTree = ( nodes, edges, edgesClass ) => {
	const copies = ( elements ) =>
		[ ...elements.values() ].map( ( element ) => {
			const copy = element.cloneNode( true );
			// So it can't be tabbed to.
			copy.removeAttribute( 'href' );
			// So it isn't found in place of the word itself, if its tree comes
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
 * Animates the word tree from one family to the next, along with the view. No
 * word is in two families, so one tree fades out as the next grows out of the
 * ground. Going to another word in the same family only moves the view.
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
 * @param {Object}   options.layout     The family's nodes and byId.
 *                                      Only changes with the family.
 * @param {number[]} options.bounds     A view that fits everything.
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
	bounds,
	strongs,
	viewBox,
	setViewBox,
} ) {
	const viewBoxRef = useRef( viewBox );
	const stopGlidingRef = useRef( () => {} );
	const stopMovingRef = useRef( () => {} );
	// What was last drawn.
	const layoutRef = useRef( null );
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
			return;
		}
		const oldLayout = layoutRef.current;
		const oldStrongs = strongsRef.current;
		layoutRef.current = layout;
		strongsRef.current = strongs;

		// The same family, even if its layout has been worked out again.
		if ( layout.nodes[ 0 ].id === oldLayout?.nodes[ 0 ].id ) {
			if ( strongs !== oldStrongs ) {
				glideTo(
					centreOn( layout.byId[ strongs ], viewBoxRef.current )
				);
			}
			return;
		}

		stopMovingRef.current();
		stopMovingRef.current = () => {};
		const oldNodes = nodesRef.current;
		const oldEdges = edgesRef.current;
		nodesRef.current = elementsById( svg, 'data-node' );
		edgesRef.current = elementsById( svg, 'data-edge' );

		const view = openingView(
			bounds,
			layout.byId[ strongs ],
			svg.getBoundingClientRect(),
			MAX_SCALE
		);

		const draw = ( amount ) => {
			const done = amount === 1;
			const at = ( { x, y } ) => ( { x: x * amount, y: y * amount } );
			const opacity = done ? '' : amount;
			layout.nodes.forEach( ( node ) => {
				const { x, y } = at( node );
				const element = nodesRef.current.get( node.id );
				element.setAttribute( 'transform', `translate(${ x },${ y })` );
				element.style.opacity = opacity;
				const edge = edgesRef.current.get( node.id );
				if ( edge ) {
					edge.setAttribute(
						'd',
						stem( at( layout.byId[ node.parent ] ), { x, y } )
					);
					edge.style.opacity = opacity;
				}
			} );
			leaversRef.current.style.opacity = 1 - amount;
			svg.toggleAttribute( 'data-moving', ! done );
			if ( done ) {
				leaversRef.current.replaceChildren();
			}
		};

		if ( ! oldLayout ) {
			// The first tree.
			draw( 1 );
			setViewBox( view );
			return;
		}

		if ( oldNodes.size + layout.nodes.length <= MAX_MOVING ) {
			leaversRef.current.replaceChildren(
				...copyTree( oldNodes, oldEdges, edgesClass )
			);
			draw( 0 );
			stopMovingRef.current = animate( draw );
		} else {
			draw( 1 );
		}
		glideTo( view );
	}, [
		layout,
		bounds,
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
