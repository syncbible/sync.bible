// External
import PropTypes from 'prop-types';
import { useId, useState } from 'react';

// Internal
import { findWords } from '../lib/word-map.js';
import { parseStrongs } from '../lib/word-list.js';
import styles from './styles.module.scss';

/**
 * A box to add a word to the map, by its Strong's number or by English, which
 * gives a choice of the words translated that way.
 */
export default function WordBox( {
	inputRef,
	dictionary,
	families,
	getColor,
	onAdd,
} ) {
	const [ text, setText ] = useState( '' );
	const [ error, setError ] = useState( null );
	// The words the English found, to choose from.
	const [ found, setFound ] = useState( [] );
	const errorId = useId();

	const add = ( strongs ) => {
		// Ready for the next one.
		setText( '' );
		setFound( [] );
		onAdd( strongs );
		inputRef.current.focus();
	};

	const onSubmit = ( event ) => {
		event.preventDefault();
		const typed = text.trim();
		if ( ! typed || ! dictionary ) {
			return;
		}
		const strongs = parseStrongs( typed );
		if ( strongs ) {
			if ( dictionary[ strongs ] ) {
				add( strongs );
			} else {
				setError( `There’s no ${ strongs } in Strong’s.` );
			}
			return;
		}
		const words = findWords( typed, dictionary, families );
		if ( ! words.length ) {
			setError(
				`Nothing is translated “${ typed }”. Try a number like G26.`
			);
			return;
		}
		setFound( words );
	};

	return (
		<form className={ styles.add } onSubmit={ onSubmit }>
			<input
				ref={ inputRef }
				type="text"
				aria-label="Add a word"
				aria-invalid={ Boolean( error ) }
				aria-describedby={ errorId }
				autoComplete="off"
				autoCorrect="off"
				spellCheck="false"
				placeholder="Add a word: G26 or love…"
				value={ text }
				onChange={ ( event ) => {
					setText( event.target.value );
					setError( null );
					setFound( [] );
				} }
				onKeyDown={ ( event ) => {
					if ( event.key === 'Escape' ) {
						setFound( [] );
					}
				} }
			/>
			<button type="submit" className={ styles.button }>
				Add
			</button>
			<div className={ styles.popup }>
				<p id={ errorId } role="status">
					{ error }
					{ found.length > 0 &&
						`${ found.length } ${
							found.length === 1 ? 'word' : 'words'
						} found. Choose one below.` }
				</p>
				{ found.length > 0 && (
					<ul className={ styles.found } aria-label="Words found">
						{ found.map( ( strongs ) => (
							<li key={ strongs }>
								<button
									type="button"
									onClick={ () => add( strongs ) }
								>
									<span
										className={ styles.swatch }
										style={ {
											'--link': getColor( strongs ),
										} }
									/>
									<strong>{ strongs }</strong>{ ' ' }
									{ dictionary[ strongs ].lemma }
									<span className={ styles.gloss }>
										{ dictionary[ strongs ].kjv_def }
									</span>
								</button>
							</li>
						) ) }
					</ul>
				) }
			</div>
		</form>
	);
}

WordBox.propTypes = {
	inputRef: PropTypes.object.isRequired,
	// Strong's dictionary and the roots and links data, once they're loaded.
	dictionary: PropTypes.object,
	families: PropTypes.object,
	// Gives a word's colour.
	getColor: PropTypes.func.isRequired,
	// Called with the word's Strong's number.
	onAdd: PropTypes.func.isRequired,
};
