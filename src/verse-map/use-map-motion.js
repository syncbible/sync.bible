// External
import { useCallback, useLayoutEffect, useRef } from 'react';

// Internal
import { carryOver } from '../lib/map-motion.js';
import { mixNumbers, planMove } from '../lib/word-tree-motion.js';
import { animate, elementsById } from '../word-tree/use-tree-motion.js';

// Moving more nodes and lines than this is too slow to look smooth.
const MAX_MOVING = 1500;

/**
 * Put a line, and its count if it has one, between two places.
 *
 * @param {Element}  line
 * @param {Element=} count
 * @param {Object}   from  { x, y }
 * @param {Object}   to    { x, y }
 */
export const placeLine = ( line, count, from, to ) => {
	line.setAttribute( 'x1', from.x );
	line.setAttribute( 'y1', from.y );
	line.setAttribute( 'x2', to.x );
	line.setAttribute( 'y2', to.y );
	if ( count ) {
		count.setAttribute( 'x', ( from.x + to.x ) / 2 );
		count.setAttribute( 'y', ( from.y + to.y ) / 2 );
	}
};

const getElements = ( svg ) => ( {
	nodes: elementsById( svg, 'data-node' ),
	lines: elementsById( svg, 'data-line' ),
	counts: elementsById( svg, 'data-count' ),
} );

// Where the drawing is on screen, and its size.
const getScreenView = ( svg ) => {
	const { a, e, f } = svg.getScreenCTM();
	return { x: e, y: f, scale: a };
};

// Copies of what has gone from the map, to fade out.
const copyLeavers = ( { nodes, lines, counts } ) =>
	[ ...lines.values(), ...counts.values(), ...nodes.values() ]
		.filter( ( element ) => ! element.isConnected )
		.map( ( element ) => {
			const copy = element.cloneNode( true );
			// So it can't be tabbed to, or found in place of the node itself.
			[
				'role',
				'tabindex',
				'aria-expanded',
				'data-node',
				'data-line',
				'data-count',
			].forEach( ( name ) =>
				[ copy, ...copy.querySelectorAll( `[${ name }]` ) ].forEach(
					( part ) => part.removeAttribute( name )
				)
			);
			return copy;
		} );

/**
 * Animates the verse map from how it looked on screen to how it looks now,
 * when nodes are opened or closed or it's scrolled to one.
 *
 * As in the word tree, the page is changed directly, as rendering it all with
 * React for every frame would be too slow. React renders everything where it
 * ends up.
 *
 * @param {Object}  options
 * @param {Object}  options.svgRef     The drawing, whose nodes have a
 *                                     data-node, lines a data-line and counts a
 *                                     data-count.
 * @param {Object}  options.leaversRef An empty group to fade nodes out in.
 * @param {Object}  options.latestRef  The node to scroll to, if any.
 * @param {Object}  options.map        { nodes, edges, from }, where from is the
 *                                     id of the node that new ones come out of.
 * @return {Object} { beforeChange, drawNodes }. Call beforeChange just before
 *                  changing the map, to animate it from how it looks then.
 *                  Call drawNodes with a Map of id => { x, y } to draw those
 *                  nodes somewhere else, until the map changes.
 */
export function useMapMotion( { svgRef, leaversRef, latestRef, map } ) {
	const stopRef = useRef( () => {} );
	const drawNodesRef = useRef( () => {} );
	// Where each node was last drawn: id => { x, y, scale }.
	const shownRef = useRef( new Map() );
	const elementsRef = useRef( null );
	// Where the drawing was on screen before the change.
	const oldViewRef = useRef( null );

	const beforeChange = useCallback( () => {
		oldViewRef.current = getScreenView( svgRef.current );
	}, [ svgRef ] );

	const drawNodes = useCallback(
		( places ) => drawNodesRef.current( places ),
		[]
	);

	useLayoutEffect( () => {
		const svg = svgRef.current;
		const oldView = oldViewRef.current;
		const oldElements = elementsRef.current;
		oldViewRef.current = null;
		stopRef.current();
		const elements = getElements( svg );
		elementsRef.current = elements;

		const draw = ( places, amount, isNew ) => {
			const done = amount === 1;
			const fade = ( element, isFading ) => {
				element.style.opacity = isFading && ! done ? amount : '';
			};
			map.nodes.forEach( ( { id } ) => {
				const { x, y, scale } = places.get( id );
				const element = elements.nodes.get( id );
				element.setAttribute(
					'transform',
					`translate(${ x },${ y })` +
						( scale === 1 ? '' : ` scale(${ scale })` )
				);
				fade( element, isNew( 'nodes', id ) );
			} );
			map.edges.forEach( ( { id, ends } ) => {
				const [ from, to ] = ends.map( ( end ) => places.get( end ) );
				const line = elements.lines.get( id );
				const count = elements.counts.get( id );
				placeLine( line, count, from, to );
				fade( line, isNew( 'lines', id ) );
				if ( count ) {
					fade( count, isNew( 'counts', id ) );
				}
			} );
			leaversRef.current.style.opacity = 1 - amount;
			if ( done ) {
				leaversRef.current.replaceChildren();
			}
			shownRef.current = places;
		};
		const ends = new Map(
			map.nodes.map( ( { id, x, y } ) => [ id, { x, y, scale: 1 } ] )
		);

		drawNodesRef.current = ( places ) => {
			stopRef.current();
			const all = new Map( ends );
			places.forEach( ( { x, y }, id ) =>
				all.set( id, { x, y, scale: 1 } )
			);
			draw( all, 1, () => false );
		};

		// What was opened can be out of view when the map is too big for the
		// screen.
		latestRef.current?.scrollIntoView( {
			block: 'center',
			inline: 'center',
		} );

		const isSmall = map.nodes.length + map.edges.length <= MAX_MOVING;
		if ( ! oldView || ! oldElements || ! isSmall ) {
			draw( ends, 1, () => false );
			return;
		}

		const view = getScreenView( svg );
		const shown = new Map(
			[ ...shownRef.current ].map( ( [ id, place ] ) => [
				id,
				carryOver( place, oldView, view ),
			] )
		);
		const starts = planMove(
			[
				...map.nodes.filter( ( { id } ) => id === map.from ),
				...map.nodes,
			].map( ( { id, x, y } ) => ( {
				id,
				x,
				y,
				parent: id === map.from ? null : map.from,
			} ) ),
			shown
		);
		const isNew = ( type, id ) => ! oldElements[ type ].has( id );

		// The ones that have gone stay as they were on screen.
		const { x, y, scale } = carryOver(
			{ x: 0, y: 0, scale: 1 },
			oldView,
			view
		);
		leaversRef.current.setAttribute(
			'transform',
			`translate(${ x },${ y }) scale(${ scale })`
		);
		leaversRef.current.replaceChildren( ...copyLeavers( oldElements ) );

		const drawAt = ( amount ) =>
			draw(
				new Map(
					map.nodes.map( ( { id } ) => {
						const start = starts.get( id );
						const end = ends.get( id );
						const [ nowX, nowY, nowScale ] = mixNumbers(
							[ start.x, start.y, start.scale ?? 1 ],
							[ end.x, end.y, end.scale ],
							amount
						);
						return [ id, { x: nowX, y: nowY, scale: nowScale } ];
					} )
				),
				amount,
				isNew
			);
		drawAt( 0 );
		stopRef.current = animate( drawAt );
	}, [ map, svgRef, leaversRef, latestRef ] );

	useLayoutEffect( () => () => stopRef.current(), [] );

	return { beforeChange, drawNodes };
}
