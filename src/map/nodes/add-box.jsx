// External
import PropTypes from 'prop-types';
import { useId, useRef, useState } from 'react';

// Internal
import styles from './styles.module.scss';

const getResultId = ( listId, index ) => `${ listId }-${ index }`;

/**
 * A box to search for verses and words to add to the map.
 *
 * @param {Object}   props
 * @param {string=}  props.label      What the box is for.
 * @param {boolean}  props.isDisabled
 * @param {Object}   props.openIds    A Set of the ids of what's open already.
 * @param {Function} props.onPrepare  Called before there's anything to search
 *                                    for.
 * @param {Function} props.search     Gets searchMap's results for some text.
 * @param {Function} props.onAdd      Called with the id of what's chosen.
 */
export default function AddBox( {
	label: boxLabel = 'Add a verse or word',
	isDisabled,
	openIds,
	onPrepare,
	search,
	onAdd,
} ) {
	const [ text, setText ] = useState( '' );
	const [ isShowing, setIsShowing ] = useState( false );
	const [ activeIndex, setActiveIndex ] = useState( 0 );
	const listId = useId();
	const listRef = useRef( null );

	const hasText = isShowing && text.trim() !== '';
	const results = hasText ? search( text ) : [];

	const choose = ( { id } ) => {
		// Ready for the next one.
		setText( '' );
		setActiveIndex( 0 );
		onAdd( id );
	};

	const moveTo = ( index ) => {
		setActiveIndex( index );
		listRef.current?.children[ index ]?.scrollIntoView( {
			block: 'nearest',
		} );
	};

	const onKeyDown = ( event ) => {
		// Choosing a letter in another keyboard's menu isn't for this one.
		if ( event.nativeEvent.isComposing ) {
			return;
		}
		if ( event.key === 'Escape' ) {
			setIsShowing( false );
		} else if ( event.key === 'ArrowDown' && ! isShowing ) {
			event.preventDefault();
			setIsShowing( true );
		} else if ( ! results.length ) {
			return;
		} else if ( event.key === 'ArrowDown' ) {
			event.preventDefault();
			moveTo( ( activeIndex + 1 ) % results.length );
		} else if ( event.key === 'ArrowUp' ) {
			event.preventDefault();
			moveTo( ( activeIndex + results.length - 1 ) % results.length );
		} else if ( event.key === 'Enter' ) {
			event.preventDefault();
			choose( results[ activeIndex ] );
		}
	};

	return (
		<div className={ styles.add }>
			<input
				type="text"
				role="combobox"
				aria-label={ boxLabel }
				aria-autocomplete="list"
				aria-expanded={ results.length > 0 }
				aria-controls={ listId }
				aria-activedescendant={
					results.length
						? getResultId( listId, activeIndex )
						: undefined
				}
				autoComplete="off"
				autoCapitalize="off"
				spellCheck="false"
				placeholder={ `${ boxLabel }…` }
				disabled={ isDisabled }
				value={ text }
				onFocus={ () => {
					onPrepare();
					setIsShowing( true );
				} }
				onBlur={ () => setIsShowing( false ) }
				onChange={ ( event ) => {
					setText( event.target.value );
					setActiveIndex( 0 );
					setIsShowing( true );
				} }
				onKeyDown={ onKeyDown }
			/>
			<ul
				ref={ listRef }
				id={ listId }
				role="listbox"
				aria-label="Verses and words"
				className={ styles.results }
				hidden={ ! results.length }
				// Keep the focus in the box.
				onMouseDown={ ( event ) => event.preventDefault() }
			>
				{ results.map( ( result, index ) => {
					const { id, type, label, english, count } = result;
					const details =
						type === 'word'
							? `${ id } · ${ count.toLocaleString() } ${
									count === 1 ? 'verse' : 'verses'
							  }`
							: 'Verse';
					return (
						<li
							key={ id }
							id={ getResultId( listId, index ) }
							role="option"
							aria-selected={ index === activeIndex }
							className={ styles.result }
							onClick={ () => choose( result ) }
							onMouseMove={ () => setActiveIndex( index ) }
						>
							<bdi>{ label }</bdi>
							{ english && <span>{ english }</span> }
							<small>
								{ openIds.has( id ) ? 'On the map' : details }
							</small>
						</li>
					);
				} ) }
			</ul>
			{ hasText && ! results.length && (
				<p className={ styles.results } role="status">
					No verses or words found
				</p>
			) }
		</div>
	);
}

AddBox.propTypes = {
	label: PropTypes.string,
	isDisabled: PropTypes.bool.isRequired,
	openIds: PropTypes.instanceOf( Set ).isRequired,
	onPrepare: PropTypes.func.isRequired,
	search: PropTypes.func.isRequired,
	onAdd: PropTypes.func.isRequired,
};
