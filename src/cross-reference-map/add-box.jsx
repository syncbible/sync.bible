// External
import PropTypes from 'prop-types';
import { useId, useState } from 'react';

// Internal
import { parseVerse } from '../lib/cross-reference-map.js';
import styles from './styles.module.scss';

/** A box to type a verse in, to add it to the map. */
export default function AddBox( { inputRef, onAdd } ) {
	const [ text, setText ] = useState( '' );
	const [ error, setError ] = useState( null );
	const errorId = useId();

	const onSubmit = ( event ) => {
		event.preventDefault();
		const typed = text.trim();
		if ( ! typed ) {
			return;
		}
		const reference = parseVerse( typed );
		if ( ! reference ) {
			setError( `Couldn’t find “${ typed }”. Try one like John 3:16.` );
			return;
		}
		// Ready for the next one.
		setText( '' );
		onAdd( reference );
	};

	return (
		<form className={ styles.add } onSubmit={ onSubmit }>
			<input
				ref={ inputRef }
				type="text"
				aria-label="Add a verse"
				aria-invalid={ Boolean( error ) }
				aria-describedby={ errorId }
				autoComplete="off"
				autoCorrect="off"
				spellCheck="false"
				placeholder="Add a verse…"
				value={ text }
				onChange={ ( event ) => {
					setText( event.target.value );
					setError( null );
				} }
			/>
			<button type="submit" className={ styles.button }>
				Add
			</button>
			<p id={ errorId } className={ styles.error } role="status">
				{ error }
			</p>
		</form>
	);
}

AddBox.propTypes = {
	inputRef: PropTypes.object.isRequired,
	// Called with the verse, { book, chapter, verse }.
	onAdd: PropTypes.func.isRequired,
};
