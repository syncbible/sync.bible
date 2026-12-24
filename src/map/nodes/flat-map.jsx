// External
import PropTypes from 'prop-types';
import { useImperativeHandle, useMemo, useRef } from 'react';

// Internal
import { arrange } from './build-map.js';
import MapLines from './map-lines';
import { getRoom } from './node-looks.js';
import { useMapMotion } from './use-map-motion.js';
import { useMapView } from './use-map-view.js';
import { useNodeDrag } from './use-node-drag.js';
import styles from './styles.module.scss';

// Room around the edge of the map.
const MARGIN = 40;

// The area to draw.
const getBounds = ( nodes ) => {
	const boxes = nodes.map( ( node ) => ( {
		...getRoom( node ),
		x: node.x,
		y: node.y,
	} ) );
	const left = Math.min( ...boxes.map( ( { x, width } ) => x - width / 2 ) );
	const right = Math.max( ...boxes.map( ( { x, width } ) => x + width / 2 ) );
	const top = Math.min( ...boxes.map( ( box ) => box.y + box.top ) );
	const bottom = Math.max( ...boxes.map( ( box ) => box.y + box.bottom ) );
	return {
		left: left - MARGIN,
		top: top - MARGIN,
		width: right - left + 2 * MARGIN,
		height: bottom - top + 2 * MARGIN,
	};
};

/**
 * The verse map in two dimensions, which can be moved by dragging it and zoomed
 * by scrolling.
 *
 * @param {Object}   props
 * @param {Object}   props.ref        Given { beforeChange }, to call just before
 *                                    changing the map so that it's animated.
 * @param {Object}   props.map        { nodes, edges, from, latest }.
 * @param {Function} props.getColor   Gives a word's colour, as in the app.
 * @param {Function} props.renderNode Renders a node, given it.
 * @param {Function} props.onMove     Called with the nodes in their new places
 *                                    when one's been dragged.
 */
export default function FlatMap( { ref, map, getColor, renderNode, onMove } ) {
	const svgRef = useRef( null );
	const leaversRef = useRef( null );
	const { beforeChange, drawNodes } = useMapMotion( {
		svgRef,
		leaversRef,
		map,
	} );
	useImperativeHandle( ref, () => ( { beforeChange } ), [ beforeChange ] );

	const nodeDrag = useNodeDrag( {
		svgRef,
		map,
		drawNodes,
		onDrop: ( draggedId, places, isSpacedOut ) => {
			const moved = map.nodes.map( ( node ) => ( {
				...node,
				...places.get( node.id ),
				// Any that were dragged before can move again.
				isPlaced: node.id === draggedId,
			} ) );
			// The others have already made room, unless there's to be less
			// motion.
			onMove(
				arrange(
					moved,
					map.edges,
					( { isPlaced } ) => ( { isFixed: isPlaced } ),
					{ isSpacedOut }
				)
			);
		},
	} );

	const bounds = useMemo( () => getBounds( map.nodes ), [ map ] );
	const viewProps = useMapView( { svgRef, map, bounds, nodeDrag } );
	// Kept, so that moving the map doesn't render it all again.
	const drawing = useMemo(
		() => (
			<>
				<MapLines edges={ map.edges } getColor={ getColor } />
				{ map.nodes.map( ( node ) => renderNode( node ) ) }
			</>
		),
		[ map, getColor, renderNode ]
	);
	return (
		<div className={ styles.canvas }>
			<svg
				ref={ svgRef }
				{ ...viewProps }
				role="group"
				aria-label="Map in 2D. Arrow keys move it, plus and minus zoom."
				// It's moved with the keyboard.
				tabIndex={ 0 }
			>
				<g
					ref={ leaversRef }
					className={ styles.leavers }
					aria-hidden="true"
				/>
				{ drawing }
			</svg>
		</div>
	);
}

FlatMap.propTypes = {
	ref: PropTypes.object,
	map: PropTypes.shape( {
		nodes: PropTypes.array.isRequired,
		edges: PropTypes.array.isRequired,
		from: PropTypes.string,
		latest: PropTypes.string,
	} ).isRequired,
	getColor: PropTypes.func.isRequired,
	renderNode: PropTypes.func.isRequired,
	onMove: PropTypes.func.isRequired,
};
