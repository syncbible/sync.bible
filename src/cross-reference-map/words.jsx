// External
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

// Internal
import styles from './styles.module.scss';

/** The words on the map, in the header. */
export default function Words( {
	words,
	dictionary,
	getColor,
	inputRef,
	setActive,
	onRemove,
} ) {
	const listRef = useRef();

	// They're in a row that scrolls, so show the one that was just added.
	const previousCount = useRef( words.length );
	useEffect( () => {
		if ( words.length > previousCount.current ) {
			listRef.current.scrollLeft = listRef.current.scrollWidth;
		}
		previousCount.current = words.length;
	}, [ words.length ] );

	return (
		<ul ref={ listRef } className={ styles.verses } aria-label="Words">
			{ words.map( ( strongs ) => (
				<li
					key={ strongs }
					onPointerEnter={ ( event ) =>
						event.pointerType === 'mouse' &&
						setActive( { strongs } )
					}
					onPointerLeave={ () => setActive( null ) }
					onFocus={ () => setActive( { strongs } ) }
					onBlur={ () => setActive( null ) }
				>
					<span
						className={ styles.swatch }
						style={ { '--link': getColor( strongs ) } }
					/>
					<a
						href={ `../wordtree/?strongs=${ strongs }` }
						title="Open in the word tree"
					>
						{ strongs } { dictionary?.[ strongs ]?.lemma }
					</a>
					<button
						type="button"
						title={ `Remove ${ strongs }` }
						aria-label={ `Remove ${ strongs }` }
						onClick={ ( event ) => {
							// Keep the keyboard's place, to remove several in
							// a row.
							const item = event.currentTarget.closest( 'li' );
							const next =
								item.nextElementSibling ||
								item.previousElementSibling;
							(
								next?.querySelector( 'button' ) ||
								inputRef.current
							).focus();
							onRemove( strongs );
						} }
					>
						×
					</button>
				</li>
			) ) }
		</ul>
	);
}

Words.propTypes = {
	words: PropTypes.arrayOf( PropTypes.string ).isRequired,
	dictionary: PropTypes.object,
	getColor: PropTypes.func.isRequired,
	// The box to add a word, to focus when there are none left.
	inputRef: PropTypes.object.isRequired,
	setActive: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};
