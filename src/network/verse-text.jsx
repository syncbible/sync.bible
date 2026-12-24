// External
import PropTypes from 'prop-types';

// Internal
import { getWordColor } from '../map/lib/word-map.js';
import styles from './styles.module.scss';

/** A verse's text, with some of its words underlined. */
export default function VerseText( { parts, isMarked } ) {
	return parts.map( ( { text, hasSpace, numbers }, index ) => {
		const strongs = numbers.find( isMarked );
		return (
			<span key={ index }>
				{ hasSpace && ' ' }
				{ strongs ? (
					<span
						className={ styles.word }
						style={ { '--word': getWordColor( strongs ) } }
					>
						{ text }
					</span>
				) : (
					text
				) }
			</span>
		);
	} );
}

VerseText.propTypes = {
	// From lib/verse-text.js.
	parts: PropTypes.array.isRequired,
	// Whether to underline a word, by its Strong's number.
	isMarked: PropTypes.func.isRequired,
};
