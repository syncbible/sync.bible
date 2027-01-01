// External
import React, { useRef, useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import classnames from 'classnames';

// Internal
import {
	goToReferenceAction,
	goToWordAction,
	openReferenceSelectorMobile,
} from '../../actions';
import bible from '../../data/bible.js';
import {
	getWords,
	isWordReference,
	parseStrongsNumbers,
} from '../../lib/reference';
import {
	getItemLabel,
	isSearchItem,
	parseSearchItem,
} from '../../lib/search-list';
import stripPointing from '../../lib/strip-pointing.js';
import { getClassNameWithSettings } from '../strongs-color';
import RemoveSvg from '../svg/remove';
import CombineReferencesToggle from '../combine-references-toggle';

// Internal
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

const getBookFromState = ( reference, scrollChapter ) => {
	if ( scrollChapter && scrollChapter.book ) {
		return scrollChapter.book;
	} else {
		if ( reference ) {
			return reference.book;
		}
	}
};
const getReferenceValue = ( reference, scrollChapter, version ) => {
	// A word list shows its words as pills, so the text starts empty.
	if ( isWordReference( reference ) ) {
		return '';
	}

	const chapter =
		scrollChapter && scrollChapter?.chapter ? scrollChapter.chapter : '';
	const book = getBookFromState( reference, scrollChapter );

	// Return empty string if book or version is not valid
	if ( ! book || ! version ) {
		return ' ';
	}

	const tranlatedBook = bible.getTranslatedBookName( book, version );
	if ( ! tranlatedBook || tranlatedBook === 'problemo' ) {
		return ' ';
	}
	return tranlatedBook + ' ' + chapter;
};

const ReferenceInput = ( { index } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const reference = useSelector( ( state ) => state.reference );
	const scrollChapter = useSelector( ( state ) => {
		if ( state.scrollChapter ) {
			return state.scrollChapter[ index ];
		}
	} );
	const version = reference[ index ]?.version ?? 'KJV';
	const referenceValue = getReferenceValue(
		reference[ index ],
		scrollChapter,
		version
	);
	const [ localReference, setLocalReference ] = useState( referenceValue );
	const referenceInputField = useRef();
	const columnWord = isWordReference( reference[ index ] )
		? reference[ index ].word
		: null;
	// Words removed here show at once, before the slower list update lands.
	const [ pendingWords, setPendingWords ] = useState( null );
	const pendingNavigation = useRef();
	const words =
		pendingWords ?? ( columnWord === null ? null : getWords( columnWord ) );

	useEffect( () => {
		setPendingWords( null );
	}, [ columnWord ] );

	const cancelPendingNavigation = () => {
		cancelAnimationFrame( pendingNavigation.current?.frame );
		clearTimeout( pendingNavigation.current?.timeout );
	};

	useEffect( () => cancelPendingNavigation, [] );
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);
	const highlightWordsWith = useSelector(
		( state ) => state.settings.highlightWordsWith
	);
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	const removeWord = ( word ) => {
		const remainingWords = words.filter( ( other ) => other !== word );
		setPendingWords( remainingWords );

		// Rebuilding the list blocks the page, so wait until the pills have
		// been painted before changing the URL.
		cancelPendingNavigation();
		pendingNavigation.current = {
			frame: requestAnimationFrame( () => {
				pendingNavigation.current.timeout = setTimeout( () =>
					dispatch(
						goToWordAction(
							remainingWords.join( ' ' ),
							index,
							'replace'
						)
					)
				);
			} ),
		};
	};

	// Backspace at the start of the text removes the last word.
	const keyDown = ( event ) => {
		const { selectionStart, selectionEnd } = event.target;
		if (
			event.key === 'Backspace' &&
			words?.length &&
			selectionStart === 0 &&
			selectionEnd === 0
		) {
			event.preventDefault();
			removeWord( words[ words.length - 1 ] );
		}
	};

	const change = ( event ) => {
		setLocalReference( event.target.value );
	};

	const getLocalReferenceObject = () => {
		const newLocalReference = bible.parseReference( localReference );
		newLocalReference.book =
			bible.Data.books[ newLocalReference.bookID - 1 ][ 0 ];
		return newLocalReference;
	};

	const goToReference = ( event ) => {
		event.preventDefault();
		const strongsNumbers = parseStrongsNumbers( localReference );
		if ( strongsNumbers ) {
			// Numbers typed beside a word list's pills are added to it.
			dispatch(
				goToWordAction(
					strongsNumbers,
					index,
					words ? 'add' : 'replace'
				)
			);
			setLocalReference( '' );
		} else if ( words && localReference.trim() === '' ) {
			// Nothing typed: leave the word list as it is.
		} else {
			dispatch( goToReferenceAction( getLocalReferenceObject(), index ) );
		}
		referenceInputField.current.blur();
	};

	useEffect( () => {
		setLocalReference( referenceValue );
	}, [ setLocalReference, referenceValue ] );

	const focus = () => {
		dispatch( openReferenceSelectorMobile( index ) );
	};

	return (
		<div className={ styles.versionSelectorFlexible }>
			<form
				onSubmit={ goToReference }
				className={ classnames(
					styles.versionSelectorInput,
					words && styles.pillsField
				) }
				onClick={ () => referenceInputField.current.focus() }
			>
				{ words &&
					words.map( ( word ) => (
						<span
							key={ word }
							className={ classnames(
								styles.pill,
								isSearchItem( word )
									? styles.searchPill
									: getClassNameWithSettings(
											word,
											highlightWordsWith,
											strongsObjectWithFamilies
									  )
							) }
							// The version the search is in, which can be
							// different from the column's.
							title={
								isSearchItem( word )
									? parseSearchItem( word ).version
									: undefined
							}
						>
							{ strongsDictionary?.[ word ] &&
								stripPointing(
									strongsDictionary[ word ].lemma
								) + ' ' }
							{ getItemLabel( word ) }
							<button
								type="button"
								className={ styles.removePill }
								title={ t( 'Remove {word}', {
									word: getItemLabel( word ),
								} ) }
								aria-label={ t( 'Remove {word}', {
									word: getItemLabel( word ),
								} ) }
								onClick={ ( event ) => {
									event.stopPropagation();
									removeWord( word );
								} }
							>
								<RemoveSvg />
							</button>
						</span>
					) ) }
				{ words?.length > 1 && (
					<CombineReferencesToggle
						className={ classnames(
							styles.pill,
							styles.combineReferences
						) }
						asButton
					/>
				) }
				<input
					type="text"
					id="goToReference"
					name="reference"
					placeholder={ words?.length ? '' : t( 'Type a reference' ) }
					className={ styles.input }
					value={ localReference }
					onChange={ change }
					onKeyDown={ keyDown }
					ref={ referenceInputField }
					onFocus={ focus }
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="off"
					spellCheck="false"
				/>
			</form>
		</div>
	);
};

ReferenceInput.propTypes = {
	index: PropTypes.number.isRequired,
};

export default React.memo( ReferenceInput );
