// External
import classnames from 'classnames';
import noop from 'lodash/noop.js';
import PropTypes from 'prop-types';
import { useMemo, useRef } from 'react';

// Internal
import { useMapView } from '../map/nodes/use-map-view.js';
import styles from './styles.module.scss';

const MARGIN = 24;
// So that a word on its own isn't enormous.
const LEAST_SIZE = 300;

// The words can't be dragged, only the picture.
const NO_NODE_DRAG = {
	isDragging: () => false,
	onPointerDown: noop,
	onPointerMove: noop,
	onPointerUp: noop,
	onPointerCancel: noop,
	onClickCapture: noop,
};

const getBounds = ( nodes ) => {
	const left = Math.min( ...nodes.map( ( { x, width } ) => x - width / 2 ) );
	const right = Math.max( ...nodes.map( ( { x, width } ) => x + width / 2 ) );
	const top = Math.min( ...nodes.map( ( { y, height } ) => y - height / 2 ) );
	const bottom = Math.max(
		...nodes.map( ( { y, height } ) => y + height / 2 )
	);
	const width = Math.max( right - left + MARGIN * 2, LEAST_SIZE );
	const height = Math.max( bottom - top + MARGIN * 2, LEAST_SIZE );
	return {
		left: ( left + right - width ) / 2,
		top: ( top + bottom - height ) / 2,
		width,
		height,
	};
};

// From 1 to 6 pixels. The strongest links are hundreds of times the weakest.
const getLineWidth = ( strength ) =>
	Math.min( 6, Math.max( 1, Math.log2( strength / 12 ) ) );

/** The words, joined to those they keep company with. */
export default function NetworkView( { map, word, onChoose } ) {
	const svgRef = useRef( null );
	const { nodes, links } = map;
	const bounds = useMemo( () => getBounds( nodes ), [ nodes ] );
	const viewProps = useMapView( {
		svgRef,
		map,
		bounds,
		nodeDrag: NO_NODE_DRAG,
	} );

	// Kept, so that moving the picture doesn't render it all again.
	const drawing = useMemo( () => {
		const places = new Map( nodes.map( ( node ) => [ node.id, node ] ) );
		const near = new Set( [ word ] );
		links.forEach( ( { a, b } ) => {
			if ( a === word || b === word ) {
				near.add( a );
				near.add( b );
			}
		} );
		const isFaint = ( ...ids ) =>
			places.has( word ) && ! ids.every( ( id ) => near.has( id ) );
		return (
			<>
				{ links.map( ( { a, b, strength } ) => (
					<line
						key={ `${ a }-${ b }` }
						className={ classnames(
							a !== word &&
								b !== word &&
								places.has( word ) &&
								styles.faint
						) }
						x1={ places.get( a ).x }
						y1={ places.get( a ).y }
						x2={ places.get( b ).x }
						y2={ places.get( b ).y }
						strokeWidth={ getLineWidth( strength ) }
					/>
				) ) }
				{ nodes.map( ( node ) => {
					const { id, x, y, width, height, english, lemma, color } =
						node;
					return (
						<g
							key={ id }
							role="button"
							tabIndex={ 0 }
							aria-pressed={ id === word }
							aria-label={ `${ english } ${ lemma }` }
							className={ classnames(
								styles.node,
								id === word && styles.chosen,
								isFaint( id ) && styles.faint
							) }
							style={ { '--group': color } }
							transform={ `translate(${ x } ${ y })` }
							onClick={ () => onChoose( id ) }
							onKeyDown={ ( event ) => {
								if ( [ 'Enter', ' ' ].includes( event.key ) ) {
									event.preventDefault();
									onChoose( id );
								}
							} }
						>
							<rect
								x={ -width / 2 }
								y={ -height / 2 }
								width={ width }
								height={ height }
								rx={ 10 }
							/>
							<text y={ -3 }>{ english }</text>
							<text y={ 13 } className={ styles.lemma }>
								{ lemma }
							</text>
						</g>
					);
				} ) }
			</>
		);
	}, [ nodes, links, word, onChoose ] );

	return (
		<svg
			ref={ svgRef }
			{ ...viewProps }
			className={ styles.network }
			role="group"
			aria-label="Network of words. Arrow keys move it, plus and minus zoom."
			// It's moved with the keyboard.
			tabIndex={ 0 }
		>
			{ drawing }
		</svg>
	);
}

NetworkView.propTypes = {
	// { nodes, links, latest }: each word as { id, x, y, width, height, english,
	// lemma, color }, the links from getNetwork, and the word to show, if any.
	map: PropTypes.object.isRequired,
	// The chosen word.
	word: PropTypes.string,
	// Called with a word's Strong's number.
	onChoose: PropTypes.func.isRequired,
};
