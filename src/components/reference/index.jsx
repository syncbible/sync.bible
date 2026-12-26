// External
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { Waypoint } from 'react-waypoint';
import classnames from 'classnames';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { setScrollChapter, setScrollChapterSynced } from '../../actions';
import { selectIsTextLoading, selectVersions } from '../../selectors';
import Chapter from './chapter';
import KeepPlace from './keep-place';
import styles from './styles.module.scss';
import { getNextChapter, getPreviousChapter } from '../../lib/reference';

let oldHeight = 0,
	scroller = null;

const getReferencesFromProps = ( nextProps ) => {
	if ( ! nextProps.reference || ! nextProps.reference.book ) {
		return null;
	}

	const book = nextProps.reference.book;
	const chapter = nextProps.reference.chapter;
	const references = [];
	const loadingPrev = false;
	const prevChapter = getPreviousChapter( { book, chapter } );
	const nextChapter = getNextChapter( { book, chapter } );

	if ( prevChapter ) {
		references.push( prevChapter );
	}
	references.push( { book, chapter } );

	if ( nextChapter ) {
		references.push( nextChapter );
	}

	return { book, chapter, references, loadingPrev };
};

const ReferenceComponent = ( props ) => {
	// We use a local component state to handle scrolling
	const [ references, setReferences ] = useState( {} );
	const stateReferencesInSync = useSelector(
		( state ) => state.settings.inSync
	);
	const referenceWindow = useRef();
	const inSync = useSelector( ( state ) => state.settings.inSync );
	const versions = useSelector( selectVersions );
	const isLoading = useSelector( selectIsTextLoading );
	const dispatch = useDispatch();

	// Only rebuild the list of chapters when the book or chapter changes, not
	// when other props (like the verse) do.
	useEffect( () => {
		setReferences( getReferencesFromProps( props ) );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ props.reference?.book, props.reference?.chapter, props.index ] );

	useLayoutEffect( () => {
		console && console.log( new Date() - timer );

		if ( typeof ga !== 'undefined' ) {
			ga( 'send', {
				hitType: 'event',
				eventCategory: 'Reference',
				eventAction: 'change',
				eventLabel: new Date() - timer,
			} );
		}
	}, [ references.book, references.chapter ] );

	useEffect( () => {
		if ( references.loadingPrev && referenceWindow.current ) {
			const newHeight = referenceWindow.current.scrollHeight;
			document.body.style.overflow = '';

			if ( referenceWindow.current.scrollTop === 0 ) {
				referenceWindow.current.scrollBy( 0, newHeight - oldHeight );
			}
		}
		// Only when a chapter has been added, not when the version changes.
	}, [ references ] );

	const handleScroll = () => {
		const debouncedScroll = ( callback ) => {
			return setTimeout( callback, 250 );
		};

		clearTimeout( scroller );
		scroller = debouncedScroll( () => {
			if ( referenceWindow.current ) {
				if ( referenceWindow.current.scrollTop < 500 ) {
					addPreviousChapter();
				}

				if (
					referenceWindow.current.scrollHeight -
						referenceWindow.current.scrollTop -
						document.documentElement.clientHeight <
					1000
				) {
					addNextChapter();
				}
			}
		} );
	};

	const handleWaypointEnter = ( event, book, chapter ) => {
		if ( event.previousPosition === 'above' ) {
			const prevChapter = getPreviousChapter( { book, chapter } );
			if ( prevChapter ) {
				if ( stateReferencesInSync ) {
					dispatch(
						setScrollChapterSynced(
							prevChapter.book,
							prevChapter.chapter
						)
					);
				} else {
					dispatch(
						setScrollChapter(
							prevChapter.book,
							prevChapter.chapter,
							props.index
						)
					);
				}
			}
		}
	};

	const handleWaypointLeave = ( event, book, chapter ) => {
		if ( event.currentPosition === 'above' ) {
			if ( stateReferencesInSync ) {
				dispatch( setScrollChapterSynced( book, chapter ) );
			} else {
				dispatch( setScrollChapter( book, chapter, props.index ) );
			}
		}
	};

	const addNextChapter = () => {
		const localReferences = references.references.slice();
		const lastReference = localReferences[ localReferences.length - 1 ];
		const nextChapter = getNextChapter( lastReference );
		const nextChapterAlreadyLoaded =
			nextChapter &&
			find( localReferences, function ( reference ) {
				return (
					reference.bookID === nextChapter.bookID &&
					reference.chapter1 === nextChapter.chapter1
				);
			} );
		if ( nextChapter && ! nextChapterAlreadyLoaded ) {
			localReferences.push( nextChapter );
		}

		setReferences( {
			book: references.book,
			chapter: references.chapter,
			references: localReferences,
			loadingPrev: false,
		} );
	};

	const addPreviousChapter = () => {
		document.body.style.overflow = 'hidden';

		const localReferences = references.references.slice();
		const firstReference = localReferences[ 0 ];
		const prevChapter = getPreviousChapter( firstReference );
		const prevChapterAlreadyLoaded =
			prevChapter &&
			find( localReferences, function ( reference ) {
				return (
					reference.book === prevChapter.book &&
					reference.chapter === prevChapter.chapter
				);
			} );

		if ( prevChapter && ! prevChapterAlreadyLoaded ) {
			localReferences.unshift( prevChapter );
		}

		oldHeight = referenceWindow.current.scrollHeight;

		setReferences( {
			book: references.book,
			chapter: references.chapter,
			references: localReferences,
			loadingPrev: true,
		} );
	};

	if ( ! references || ! references.book ) {
		return null;
	}

	const classname = classnames(
		styles.reference,
		inSync ? null : styles.isNotSync
	);
	const currentBook = references.book;
	const currentChapter = references.chapter;

	const referenceHasEndVerse = () => {
		return props.reference.endVerse;
	};

	if ( referenceHasEndVerse() || props.reference?.version === 'All' ) {
		return (
			<div className={ classname } data-text tabIndex={ 0 }>
				<div
					className={ styles.referenceInner }
					key={ currentBook + currentBook }
				>
					<Chapter
						book={ currentBook }
						chapter={ currentChapter }
						index={ props.index }
						useVirtualization={ true }
					/>
				</div>
			</div>
		);
	}

	return (
		<div
			id={ 'referenceWindow' + props.index }
			className={ classname }
			data-text
			tabIndex={ 0 }
			key={ currentBook + '-' + currentChapter }
			ref={ referenceWindow }
			onScroll={ handleScroll }
		>
			<KeepPlace
				scroller={ referenceWindow }
				text={ `${ versions } ${ isLoading }` }
			/>
			{ references.references &&
				references.references.map( ( referencesItem ) => {
					const book = referencesItem.book;
					const chapter = referencesItem.chapter;

					return (
						// Keyed by chapter, so adding one before it doesn't move the
						// focused word into another verse.
						<div
							className={ styles.referenceInner }
							key={ book + chapter }
							data-place={ `${ book } ${ chapter }` }
						>
							<Waypoint
								onEnter={ ( event ) =>
									handleWaypointEnter( event, book, chapter )
								}
								onLeave={ ( event ) =>
									handleWaypointLeave( event, book, chapter )
								}
							/>
							<Chapter
								book={ book }
								chapter={ chapter }
								index={ props.index }
								useVirtualization={ false }
							/>
						</div>
					);
				} ) }
		</div>
	);
};

ReferenceComponent.propTypes = {
	reference: PropTypes.shape( {
		book: PropTypes.string,
		chapter: PropTypes.number,
		verse: PropTypes.oneOfType( [ PropTypes.number, PropTypes.string ] ),
		endVerse: PropTypes.oneOfType( [ PropTypes.number, PropTypes.string ] ),
		version: PropTypes.string,
	} ),
	index: PropTypes.number,
};

export default React.memo( ReferenceComponent );
