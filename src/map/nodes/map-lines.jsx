// External
import PropTypes from 'prop-types';

// Internal
import { isStrongs } from '../../lib/word.js';
import { wordColor } from './node-looks.js';
import styles from './styles.module.scss';

// For a line to a word that's in a verse nearby, rather than the verse itself.
const NEAR_OPACITY = 0.35;

/**
 * The lines between nodes, with how often a word is in a verse if it's more than
 * once. Lines to a word in a verse nearby are fainter. PlaceLine puts them where
 * they go.
 *
 * @param {Object}   props
 * @param {Array}    props.edges    Each { id, word, count, distance }.
 * @param {Function} props.getColor Gives a word's colour, as in the app.
 */
export default function MapLines( { edges, getColor } ) {
	return (
		<>
			<g className={ styles.edges }>
				{ edges.map( ( { id, word, distance } ) => (
					<line
						key={ id }
						data-line={ id }
						stroke={
							isStrongs( word ) ? getColor( word ) : wordColor()
						}
						strokeOpacity={ distance ? NEAR_OPACITY : undefined }
					/>
				) ) }
			</g>
			{ edges
				// How often it's in the verse itself.
				.filter( ( { count, distance } ) => count > 1 && ! distance )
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
		</>
	);
}

MapLines.propTypes = {
	edges: PropTypes.arrayOf(
		PropTypes.shape( {
			id: PropTypes.string.isRequired,
			word: PropTypes.string.isRequired,
			count: PropTypes.number,
			distance: PropTypes.number,
		} )
	).isRequired,
	getColor: PropTypes.func.isRequired,
};
