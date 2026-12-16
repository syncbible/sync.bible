// External
import PropTypes from 'prop-types';
import { useImperativeHandle, useRef } from 'react';

// Internal
import { arrange } from './build-map.js';
import MapLines from './map-lines';
import { getRoom } from './node-looks.js';
import { useMapMotion } from './use-map-motion.js';
import { useNodeDrag } from './use-node-drag.js';
import styles from './styles.module.scss';

// Room around the edge of the map.
const MARGIN = 40;
// The least a drawing is shrunk before it scrolls, so that it can be read.
const MIN_SCALE = 0.65;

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
 * The verse map in two dimensions.
 *
 * @param {Object}   props
 * @param {Object}   props.ref        Given { beforeChange }, to call just before
 *                                    changing the map so that it's animated.
 * @param {Object}   props.map        { nodes, edges, from, latest }.
 * @param {Function} props.renderNode Renders a node, given it and a ref for it.
 * @param {Function} props.onMove     Called with the nodes in their new places
 *                                    when one's been dragged.
 */
export default function FlatMap( { ref, map, renderNode, onMove } ) {
	const latestRef = useRef( null );
	const svgRef = useRef( null );
	const leaversRef = useRef( null );
	const { beforeChange, drawNodes } = useMapMotion( {
		svgRef,
		leaversRef,
		latestRef,
		map,
	} );
	useImperativeHandle( ref, () => ( { beforeChange } ), [ beforeChange ] );

	const dragProps = useNodeDrag( {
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

	const { left, top, width, height } = getBounds( map.nodes );
	return (
		<div className={ styles.canvas }>
			<svg
				ref={ svgRef }
				{ ...dragProps }
				viewBox={ `${ left } ${ top } ${ width } ${ height }` }
				style={ {
					minHeight: height * MIN_SCALE,
					minWidth: width * MIN_SCALE,
				} }
			>
				<g
					ref={ leaversRef }
					className={ styles.leavers }
					aria-hidden="true"
				/>
				<MapLines edges={ map.edges } />
				{ map.nodes.map( ( node ) =>
					renderNode(
						node,
						node.id === map.latest ? latestRef : null
					)
				) }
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
	renderNode: PropTypes.func.isRequired,
	onMove: PropTypes.func.isRequired,
};
