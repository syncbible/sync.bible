// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import React, { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';

// Internal
import { goToReferenceAction } from '../../actions/index.js';
import {
	closeReferenceSelectorMobile,
	toggleReferenceSelectorMobile,
	referenceSelectorMobileSetBook,
} from '../../actions';
import ArrowBackIcon from '../svg/arrow-back';
import styles from './styles.module.scss';
import bible from '../../data/bible.js';
import { getNextInGrid } from '../../lib/keyboard-navigation';
import { useTranslate } from '../../lib/i18n';

const ReferenceSelectorMobile = ( { index, version } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const containerRef = useRef( null );
	// The book to focus when going between the books and their chapters with
	// the keyboard, as the option that had focus is gone.
	const bookToFocus = useRef( null );
	const currentBook = useSelector(
		( state ) => state.reference[ index ]?.book
	);
	const currentChapter = useSelector(
		( state ) => state.reference[ index ]?.chapter
	);
	const open = useSelector(
		( state ) => state.referenceSelectorMobile[ index ].open
	);
	const bookIndex = useSelector(
		( state ) => state.referenceSelectorMobile[ index ].bookIndex
	);
	const bookName = useSelector(
		( state ) => state.referenceSelectorMobile[ index ].bookName
	);

	const isRTL = bible.isRtlVersion( version );

	const toggleList = () => {
		dispatch( toggleReferenceSelectorMobile( index ) );
	};

	const openBook = ( bookName, bookIndex ) => {
		dispatch(
			referenceSelectorMobileSetBook( bookName, bookIndex, index )
		);
	};

	const close = () => {
		bookToFocus.current = null;
		dispatch( closeReferenceSelectorMobile( index ) );
	};

	useEffect( () => {
		const handleClickOutside = ( event ) => {
			if (
				containerRef.current &&
				! containerRef.current.contains( event.target ) &&
				open
			) {
				dispatch( closeReferenceSelectorMobile( index ) );
			}
		};

		if ( open ) {
			document.addEventListener( 'mousedown', handleClickOutside );
		}

		return () => {
			document.removeEventListener( 'mousedown', handleClickOutside );
		};
	}, [ open, index, dispatch ] );

	useEffect( () => {
		if ( bookToFocus.current !== null && open ) {
			const options = [
				...containerRef.current.querySelectorAll( '[data-option]' ),
			];
			const option = bookName
				? options.find(
						( { dataset } ) => dataset.option === 'current'
				  )
				: options[ bookToFocus.current ];
			( option ?? options[ 0 ] ).focus();
			bookToFocus.current = null;
		}
	}, [ open, bookName ] );

	const handleKeyDown = ( event ) => {
		const { key, target } = event;
		if ( event.altKey || event.ctrlKey || event.metaKey ) {
			return;
		}

		if ( key === 'Enter' || key === ' ' ) {
			event.preventDefault();
			bookToFocus.current = bookIndex ?? 0;
			target.click();
			return;
		}

		if ( key === 'Escape' ) {
			if ( bookName ) {
				bookToFocus.current = bookIndex;
				backToBooks( event );
			} else {
				// Focusing the input opens the list, so close it afterwards.
				containerRef.current
					.closest( '[dir]' )
					.querySelector( 'input[name="reference"]' )
					.focus();
				close();
			}
			return;
		}

		const options = [
			...containerRef.current.querySelectorAll( '[data-option]' ),
		];
		const next = getNextInGrid(
			options.map( ( option ) => option.getBoundingClientRect() ),
			options.indexOf( target ),
			key,
			{ wraps: !! bookName, isRTL }
		);
		if ( next !== null ) {
			options[ next ].focus();
		}
		if ( key.startsWith( 'Arrow' ) || key === 'Home' || key === 'End' ) {
			event.preventDefault();
		}
	};

	const goToReference = ( newReference ) => {
		close();
		dispatch( goToReferenceAction( newReference, index ) );
	};

	const backToBooks = ( event ) => {
		event.preventDefault();
		toggleList();
		toggleList();
	};

	const renderReferenceLink = ( book, chapter, linkText, isCurrent ) => {
		return (
			<a
				className={ styles.referenceLink }
				key={ book + chapter }
				role="button"
				tabIndex={ -1 }
				data-option={ isCurrent ? 'current' : '' }
				onClick={ () =>
					goToReference( {
						book: book,
						chapter: chapter,
						verse: 1,
					} )
				}
			>
				{ linkText }
			</a>
		);
	};

	const renderChapterList = () => {
		const chapters = bible.Data.verses[ bookIndex ];
		return (
			<div className={ styles.chapterList }>
				<a
					className={ styles.back }
					onClick={ backToBooks }
					role="button"
					tabIndex={ -1 }
					aria-label={ t( 'Back to books' ) }
				>
					<ArrowBackIcon />
				</a>
				<div className={ styles.chapterName }>
					{ bible.getTranslatedBookName( bookName, version ) }
				</div>
				<div className={ styles.chapterBlocks }>
					{ chapters.map( ( numberOfVerses, chapterNumber ) => {
						return renderReferenceLink(
							bookName,
							chapterNumber + 1,
							chapterNumber + 1,
							bookName === currentBook &&
								chapterNumber + 1 === currentChapter
						);
					} ) }
				</div>
			</div>
		);
	};

	const renderBookList = () => {
		return (
			<div className={ styles.bookList }>
				<div className={ styles.bookColumn }>
					{ bible.Data.books.slice( 0, 39 ).map( ( book, index ) => {
						return renderBookLink( book[ 0 ], index );
					} ) }
				</div>
				<div className={ styles.bookColumn }>
					{ bible.Data.books.slice( 39, 66 ).map( ( book, index ) => {
						return renderBookLink( book[ 0 ], index + 39 );
					} ) }
				</div>
			</div>
		);
	};

	const renderBookLink = ( book, index ) => {
		const chapters = bible.Data.verses[ index ];
		const tranlatedBook = bible.getTranslatedBookName( book, version );
		let bookLink = null;

		bookLink = (
			<div
				onClick={ () => openBook( book, index ) }
				role="button"
				tabIndex={ -1 }
				data-option={ book === currentBook ? 'current' : '' }
			>
				{ ' ' }
				{ tranlatedBook }
			</div>
		);
		if ( chapters.length === 1 ) {
			bookLink = renderReferenceLink(
				book,
				1,
				tranlatedBook,
				book === currentBook
			);
		}

		return (
			<div key={ index } className={ styles.bookLink }>
				{ bookLink }
			</div>
		);
	};

	// <button type="button" className={ open ? styles.openButton : styles.button } onClick={ ( event ) => toggleList( event ) }><BookSVG /></button>
	const classes = classnames(
		styles.chapterSelector,
		isRTL ? styles.isRTL : ''
	);

	return (
		<span className={ styles.referenceSelectorMobile }>
			{ open && (
				<div
					className={ classes }
					ref={ containerRef }
					data-options
					onKeyDown={ handleKeyDown }
				>
					{ ! bookName && renderBookList() }
					{ bookName && renderChapterList() }
				</div>
			) }
		</span>
	);
};

ReferenceSelectorMobile.propTypes = {
	index: PropTypes.number.isRequired,
	version: PropTypes.string.isRequired,
};

export default React.memo( ReferenceSelectorMobile );
