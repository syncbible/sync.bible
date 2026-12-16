// External
import PropTypes from 'prop-types';

// Internal
import { isStrongs } from '../lib/word.js';
import { wordColor } from './node-looks.js';
import styles from './styles.module.scss';

/**
 * The lines between nodes, with how often a word is in a verse if it's more than
 * once. PlaceLine puts them where they go.
 *
 * @param {Object} props
 * @param {Array}  props.edges Each { id, word, count }.
 */
export default function MapLines( { edges } ) {
	return (
		<>
			<g className={ styles.edges }>
				{ edges.map( ( { id, word } ) => (
					<line
						key={ id }
						data-line={ id }
						stroke={ wordColor( isStrongs( word ) ? word : null ) }
					/>
				) ) }
			</g>
			{ edges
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
		</>
	);
}

MapLines.propTypes = {
	edges: PropTypes.arrayOf(
		PropTypes.shape( {
			id: PropTypes.string.isRequired,
			word: PropTypes.string.isRequired,
			count: PropTypes.number,
		} )
	).isRequired,
};
