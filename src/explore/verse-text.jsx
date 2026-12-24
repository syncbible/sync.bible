// External
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import { getWordColor } from '../map/lib/word-map.js';
import styles from './styles.module.scss';

/**
 * A verse's text, with some of its words marked. They're buttons if there's
 * something to do with them.
 */
export default function VerseText( { parts, isMarked, selected, onSelect } ) {
	return parts.map( ( { text, hasSpace, numbers }, index ) => {
		const strongs = numbers.includes( selected )
			? selected
			: numbers.find( isMarked );
		const word = {
			className: classnames(
				styles.word,
				strongs === selected && styles.selected
			),
			style: strongs && { '--word': getWordColor( strongs ) },
			children: text,
		};
		return (
			<span key={ index }>
				{ hasSpace && ' ' }
				{ ! strongs && text }
				{ strongs && ! onSelect && <span { ...word } /> }
				{ strongs && onSelect && (
					<button
						type="button"
						aria-pressed={ strongs === selected }
						onClick={ () => onSelect( strongs ) }
						{ ...word }
					/>
				) }
			</span>
		);
	} );
}

VerseText.propTypes = {
	// From lib/verse-text.js.
	parts: PropTypes.array.isRequired,
	// Whether to mark a word, by its Strong's number.
	isMarked: PropTypes.func.isRequired,
	selected: PropTypes.string,
	// Called with a word's Strong's number.
	onSelect: PropTypes.func,
};
