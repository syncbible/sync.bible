// External
import { useEffect, useRef } from 'react';

// Internal
import { getFirstWord, getNextWordPosition } from '../lib/keyboard-navigation';
import { isValidWord } from '../lib/word';

// On the elements that scroll the text, which are its Tab stops.
const TEXT = '[data-text]';
const VERSE = '[data-verse]';
const VERSE_NUMBER = '[data-verse-number]';
const WORD = '.single, ' + VERSE_NUMBER;

const isStrongsNumber = ( className ) =>
	/^[HG]\d+[a-z]?$/i.test( className ) && isValidWord( className );

// A verse's number, followed by its words.
//
// Words without a Strong's number have no details to open, but can still be
// picked for a search.
const getWords = ( verse ) => {
	const isPicking = verse.closest( '.search-select' ) !== null;
	return [ ...verse.querySelectorAll( WORD ) ].filter(
		( word ) =>
			word.textContent.trim() &&
			( isPicking ||
				word.matches( VERSE_NUMBER ) ||
				[ ...word.classList ].some( isStrongsNumber ) )
	);
};

// Each verse is a row, with a child for each column.
const getColumn = ( verse ) =>
	Array.prototype.indexOf.call( verse.parentElement.children, verse );

const getVersesInColumn = ( text, column ) =>
	[ ...text.querySelectorAll( VERSE ) ].filter(
		( verse ) => getColumn( verse ) === column
	);

const getFirstWordInVerse = ( verse ) => {
	const words = getWords( verse );
	return words[ getFirstWord( words.length ) ];
};

const isInView = ( element, text ) => {
	const { top, bottom } = element.getBoundingClientRect();
	const view = text.getBoundingClientRect();
	return bottom > view.top && top < view.bottom;
};

const focusWord = ( word ) => {
	// Only the focused word can be focused, so clicking on words doesn't stop
	// the arrow keys scrolling.
	word.setAttribute( 'tabindex', '-1' );
	word.setAttribute( 'role', 'button' );
	word.focus( { preventScroll: true } );
	word.scrollIntoView( { block: 'nearest' } );
};

// Start from the current verse, or the first on the screen if it has been
// scrolled away.
const focusFirstWord = ( text ) => {
	const verses = [ ...text.querySelectorAll( VERSE ) ].filter(
		( verse ) => isInView( verse, text ) && getWords( verse ).length
	);
	const verse =
		verses.find( ( { dataset } ) => dataset.verse === 'current' ) ??
		verses[ 0 ];
	if ( verse ) {
		focusWord( getFirstWordInVerse( verse ) );
	}
};

const moveToWord = ( word, key ) => {
	const text = word.closest( TEXT );
	const currentVerse = word.closest( VERSE );
	const verses = getVersesInColumn( text, getColumn( currentVerse ) );
	const words = verses.map( getWords );
	const verse = verses.indexOf( currentVerse );
	const next = getNextWordPosition(
		words.map( ( { length } ) => length ),
		{ verse, word: words[ verse ].indexOf( word ) },
		key,
		currentVerse.dir === 'rtl'
	);
	if ( next ) {
		focusWord( words[ next.verse ][ next.word ] );
	}
};

// The same verse in the next or previous column that has words.
const getWordInNextColumn = ( word, isBackwards ) => {
	let verse = word.closest( VERSE );
	do {
		verse = isBackwards
			? verse.previousElementSibling
			: verse.nextElementSibling;
	} while (
		verse &&
		! ( verse.matches( VERSE ) && getFirstWordInVerse( verse ) )
	);
	return verse && getFirstWordInVerse( verse );
};

/**
 * Lets the words in the text be chosen with the keyboard. Tab reaches the
 * text, the arrow keys move between its words and verse numbers, Enter chooses
 * one, and Escape goes back to scrolling.
 *
 * There are thousands of words on the page, so the events are handled here
 * rather than by each of them.
 *
 * @return {Object} Event handlers for an element containing the text.
 */
export const useWordNavigation = () => {
	// Whether focus is moving because Tab was pressed, rather than a click or
	// coming back to the window.
	const isTabbing = useRef( false );
	useEffect( () => {
		const handleKeyDown = ( { key } ) => {
			isTabbing.current = key === 'Tab';
		};
		const stopTabbing = () => {
			isTabbing.current = false;
		};
		window.addEventListener( 'keydown', handleKeyDown, true );
		window.addEventListener( 'pointerdown', stopTabbing, true );
		window.addEventListener( 'blur', stopTabbing );
		return () => {
			window.removeEventListener( 'keydown', handleKeyDown, true );
			window.removeEventListener( 'pointerdown', stopTabbing, true );
			window.removeEventListener( 'blur', stopTabbing );
		};
	}, [] );

	const onFocus = ( { target } ) => {
		if ( isTabbing.current && target.matches( TEXT ) ) {
			focusFirstWord( target );
		}
	};

	const onBlur = ( { target } ) => {
		if ( target.matches( WORD ) ) {
			target.removeAttribute( 'tabindex' );
			target.removeAttribute( 'role' );
		}
	};

	const onKeyDown = ( event ) => {
		const { key, target } = event;
		if ( event.altKey || event.ctrlKey || event.metaKey ) {
			return;
		}

		if ( target.matches( TEXT ) && key === 'Enter' ) {
			event.preventDefault();
			focusFirstWord( target );
			return;
		}

		if ( ! target.matches( WORD ) ) {
			return;
		}

		const text = target.closest( TEXT );
		switch ( key ) {
			case 'Enter':
			case ' ':
				event.preventDefault();
				target.click();
				break;
			case 'Escape':
				text.focus( { preventScroll: true } );
				break;
			case 'Tab': {
				const word = getWordInNextColumn( target, event.shiftKey );
				if ( word ) {
					event.preventDefault();
					focusWord( word );
				} else if ( event.shiftKey ) {
					// Go past the text, which would only come back here.
					text.setAttribute( 'tabindex', '-1' );
					setTimeout( () => text.setAttribute( 'tabindex', '0' ) );
				}
				break;
			}
			case 'ArrowLeft':
			case 'ArrowRight':
			case 'ArrowUp':
			case 'ArrowDown':
			case 'Home':
			case 'End':
				event.preventDefault();
				moveToWord( target, key );
		}
	};

	return { onFocus, onBlur, onKeyDown };
};
