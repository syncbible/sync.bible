// External
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

// Internal
import { getPassageAddress, getVerseName } from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import styles from './styles.module.scss';

/** The verses whose links are on the map, in the header. */
export default function Verses( {
	references,
	versions,
	inputRef,
	setActive,
	onRemove,
} ) {
	const listRef = useRef();

	// They're in a row that scrolls, so show the one that was just added.
	const previousCount = useRef( references.length );
	useEffect( () => {
		if ( references.length > previousCount.current ) {
			listRef.current.scrollLeft = listRef.current.scrollWidth;
		}
		previousCount.current = references.length;
	}, [ references.length ] );

	return (
		<ul ref={ listRef } className={ styles.verses } aria-label="Verses">
			{ references.map( ( reference ) => {
				const position = getReferencePosition( reference );
				const name = getVerseName( reference );
				return (
					<li
						key={ position }
						onPointerEnter={ ( event ) =>
							event.pointerType === 'mouse' &&
							setActive( { position } )
						}
						onPointerLeave={ () => setActive( null ) }
						onFocus={ () => setActive( { position } ) }
						onBlur={ () => setActive( null ) }
					>
						<a
							href={ getPassageAddress( reference, versions ) }
							title="Open in sync.bible"
						>
							{ name }
						</a>
						<button
							type="button"
							title={ `Remove ${ name }` }
							aria-label={ `Remove ${ name }` }
							onClick={ ( event ) => {
								// Keep the keyboard's place, to remove several
								// in a row.
								const item =
									event.currentTarget.closest( 'li' );
								const next =
									item.nextElementSibling ||
									item.previousElementSibling;
								(
									next?.querySelector( 'button' ) ||
									inputRef.current
								).focus();
								onRemove( reference );
							} }
						>
							×
						</button>
					</li>
				);
			} ) }
		</ul>
	);
}

Verses.propTypes = {
	references: PropTypes.arrayOf( PropTypes.object ).isRequired,
	versions: PropTypes.arrayOf( PropTypes.string ).isRequired,
	// The box to add a verse, to focus when there are none left.
	inputRef: PropTypes.object.isRequired,
	setActive: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};
