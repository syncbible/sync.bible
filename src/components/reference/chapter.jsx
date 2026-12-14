// External
import React, { useEffect, useRef, Fragment, useMemo } from 'react';
import { Waypoint } from 'react-waypoint';
import { useDispatch, useSelector, useStore, shallowEqual } from 'react-redux';
import PropTypes from 'prop-types';
import { Virtuoso } from 'react-virtuoso';

// Internal
import bible from '../../data/bible.js';
import { fetchData, setScrollChapterHarmonised } from '../../actions';
import Title from './title';
import VerseWrapper from './verse-wrapper';
import SingleVerseView from './single-verse-view';
import styles from './styles.module.scss';
import {
	mapVersionToData,
	getNumberOfVerses,
	getHarmonisedReference,
} from '../../lib/reference';
import copyToClipboardHelper from '../../lib/copy-to-clipboard-helper';
import { DOCK_HEIGHT } from '../../constants/dimensions';
import { getChapterText } from '../../lib/reference-text';

// Pixels between the header and the verse scrolled to.
const SCROLL_GAP = 8;

// The data files needed to show every column, e.g. LC needs original and LC.
function getDataKeysForReference( reference ) {
	const keys = [];
	( reference || [] ).forEach( ( { book, version } ) => {
		keys.push( mapVersionToData( book, version ) );
		if ( version === 'LC' ) {
			keys.push( 'LC' );
		}
	} );
	return keys;
}

function getLanguageFromVersion( version, book ) {
	if ( version === 'original' ) {
		if ( bible.Data.otBooks.indexOf( book ) > -1 ) {
			return 'hbo';
		}

		return 'grc';
	}
	return bible.Data.supportedVersions[ version ]?.language || 'en';
}

const Chapter = ( { book, chapter, index, useVirtualization = false } ) => {
	const { reference, inSync } = useSelector(
		( state ) => ( {
			reference: state.reference,
			inSync: state.settings.inSync,
		} ),
		shallowEqual
	);

	// Which of the data files the columns need haven't been requested yet.
	// This is a string so the component only re-renders when the list changes,
	// not every time any data finishes loading.
	const missingDataKeys = useSelector( ( state ) =>
		getDataKeysForReference( state.reference )
			.filter( ( dataKey ) => ! state.data[ dataKey ] )
			.join( ',' )
	);
	const store = useStore();
	const dispatch = useDispatch();

	// used to scroll to the current chapter
	const currentRef = useRef();

	// Only dispatch fetches for versions we don't have yet
	useEffect( () => {
		if ( missingDataKeys ) {
			missingDataKeys.split( ',' ).forEach( ( dataKey ) => {
				dispatch( fetchData( dataKey ) );
			} );
		}
	}, [ missingDataKeys, dispatch ] );

	const currentReference = reference?.[ index ];
	// Some translations number verses differently from the KJV (e.g. the ESV
	// has 15 verses in 3 John where the KJV has 14), so use the longest
	// chapter among the versions shown rather than cutting at the KJV count.
	// Returns a number, so this only re-renders when the count changes.
	const numberOfVerses = useSelector( ( state ) => {
		if ( ! book || ! chapter ) {
			return 0;
		}
		const kjvCount = getNumberOfVerses( { book, chapter } );
		if ( book === 'Harmony' ) {
			return kjvCount;
		}
		const versions = inSync
			? ( state.reference || [] ).map( ( { version } ) => version )
			: [ state.reference?.[ index ]?.version ];
		return versions.reduce( ( max, version ) => {
			const chapterData =
				state.data[ mapVersionToData( book, version ) ]?.[ book ]?.[
					chapter - 1
				];
			return chapterData?.length > max ? chapterData.length : max;
		}, kjvCount );
	} );

	// Memoize verseMap to avoid recreating on every render
	const verseMap = useMemo( () => {
		const map = [];
		for ( let number = 0; number < numberOfVerses; number++ ) {
			map.push( number );
		}
		return map;
	}, [ numberOfVerses ] );

	const startVerse = currentReference?.verse;
	const endVerse = currentReference?.endVerse;

	// Filter verses if we have a range
	const filteredVerses = useMemo( () => {
		if ( ! endVerse || ! startVerse ) {
			return verseMap;
		}
		return verseMap.filter( ( verse, verseNumber ) => {
			return verseNumber + 1 >= startVerse && verseNumber < endVerse;
		} );
	}, [ verseMap, startVerse, endVerse ] );

	// Only scroll when the reference changes, not on every render. Scroll
	// again once the text has loaded, because the placeholders shown while
	// it loads aren't the same height as the verses.
	const isLoading = useSelector( ( state ) =>
		getDataKeysForReference( state.reference ).some(
			( dataKey ) =>
				! state.data[ dataKey ] ||
				Object.keys( state.data[ dataKey ] ).length === 0
		)
	);
	useEffect( () => {
		if ( currentReference ) {
			scrollToCurrentChapter();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		currentReference?.book,
		currentReference?.chapter,
		currentReference?.verse,
		isLoading,
	] );

	// Guard against missing reference, book or chapter during initialization.
	// (After all the hooks, so they always run in the same order.)
	if ( ! currentReference || ! book || ! chapter ) {
		return null;
	}

	const version = currentReference.version;

	const scrollToCurrentChapter = () => {
		const currrentChapter = currentRef.current;
		const referenceWindow = document.getElementById(
			'referenceWindow' + index
		);
		if ( currrentChapter && referenceWindow ) {
			// Subtract DOCK_HEIGHT to position verse at bottom of dock, and
			// leave a small gap so the verse's buttons aren't under it.
			const targetPosition =
				currrentChapter.offsetTop - DOCK_HEIGHT - SCROLL_GAP;
			const startPosition = referenceWindow.scrollTop;
			const distance = targetPosition - startPosition;
			const duration = 200; // milliseconds
			let start = null;

			const animation = ( currentTime ) => {
				if ( start === null ) start = currentTime;
				const timeElapsed = currentTime - start;
				const progress = Math.min( timeElapsed / duration, 1 );

				// Ease out quad for smoother deceleration
				const ease = 1 - Math.pow( 1 - progress, 2 );

				referenceWindow.scrollTop = startPosition + distance * ease;

				if ( timeElapsed < duration ) {
					requestAnimationFrame( animation );
				}
			};

			requestAnimationFrame( animation );
		}
	};

	const isCurrentRef = ( verseNumber ) => {
		if ( verseNumber === null ) {
			return false;
		}
		return currentReference &&
			currentReference.book === book &&
			currentReference.chapter === chapter &&
			currentReference.verse === verseNumber + 1
			? currentRef
			: null;
	};

	const customClickHandler = ( referenceToCopy ) => {
		const chapterReference =
			typeof referenceToCopy === 'string'
				? { book, chapter, version: referenceToCopy }
				: referenceToCopy;
		const chapterText = getChapterText( {
			...chapterReference,
			data: store.getState().data,
		} );

		if ( chapterText ) {
			copyToClipboardHelper( chapterText );
		}
	};

	const getSyncVerses = () => {
		let parsedReference;
		const title = (
			<div className={ styles.chapterColumn }>
				{ reference.map( ( { version }, index ) => {
					let newBook = book,
						newChapter = chapter;
					if ( reference[ index ].book === 'Harmony' ) {
						const parsedReference = getHarmonisedReference( {
							book,
							chapter,
							verseNumber: 0, //TODO
							index,
						} );
						newBook = parsedReference.book;
						newChapter = parsedReference.chapter;
					}

					return (
						<Fragment key={ index }>
							<Title
								book={ newBook }
								chapter={ newChapter }
								version={ version }
								key={ index }
								customClickHandler={ customClickHandler }
								columnIndex={ index }
							/>
						</Fragment>
					);
				} ) }
			</div>
		);

		const renderSyncVerse = ( verseIndex ) => {
			const verseNumber = useVirtualization
				? filteredVerses[ verseIndex ]
				: verseIndex;

			if ( ! useVirtualization && endVerse && startVerse ) {
				if ( verseNumber + 1 < startVerse || verseNumber >= endVerse ) {
					return null;
				}
			}

			return (
				<div
					className={ styles.singleReference }
					key={ verseNumber }
					ref={ isCurrentRef( verseNumber ) }
				>
					{ book === 'Harmony' && (
						<Waypoint
							topOffset={ 0 }
							onEnter={ ( { previousPosition } ) => {
								if ( previousPosition === 'above' ) {
									dispatch(
										setScrollChapterHarmonised(
											chapter,
											verseNumber
										)
									);
								}
							} }
							onLeave={ ( { currentPosition } ) => {
								if ( currentPosition === 'above' ) {
									dispatch(
										setScrollChapterHarmonised(
											chapter,
											verseNumber
										)
									);
								}
							} }
						>
							<span
								style={ {
									height: '1px',
								} }
							/>
						</Waypoint>
					) }
					{ reference.map( ( { version }, index ) => {
						if ( book === 'Harmony' ) {
							parsedReference = getHarmonisedReference( {
								book,
								chapter,
								verseNumber,
								index,
							} );
						} else {
							parsedReference = {
								book,
								chapter,
								verseNumber,
								index,
							};
						}
						const newVerseNumber =
							parsedReference.verseNumber !== null
								? parsedReference.verseNumber + 1
								: null;

						// Render empty placeholder if chapter or verse is null (Harmony mode)
						if (
							parsedReference.chapter === null ||
							newVerseNumber === null
						) {
							return (
								<div
									key={ 'empty-' + index }
									className={ styles.verseWrapper }
									style={ {
										flexBasis: 0,
										flexGrow: 1,
										maxWidth: '600px',
									} }
								>
									{ /* Empty column placeholder */ }
								</div>
							);
						}

						return (
							<VerseWrapper
								lang={ getLanguageFromVersion( version, book ) }
								book={ parsedReference.book }
								version={ version }
								chapter={ parsedReference.chapter }
								verse={ newVerseNumber }
								key={ 'versewrapper' + index + newVerseNumber }
								isCurrentRef={
									!! isCurrentRef(
										parsedReference.verseNumber
									)
								}
								columnIndex={ index }
							/>
						);
					} ) }
				</div>
			);
		};

		// Use virtualization or regular map based on prop
		if ( useVirtualization ) {
			return (
				<div>
					{ title }
					<Virtuoso
						totalCount={ filteredVerses.length }
						itemContent={ renderSyncVerse }
						useWindowScroll
						customScrollParent={
							typeof window !== 'undefined'
								? document.getElementById(
										'referenceWindow' + index
								  )
								: undefined
						}
					/>
				</div>
			);
		}

		return (
			<div>
				{ title }
				{ verseMap.map( ( verse, verseNumber ) =>
					renderSyncVerse( verseNumber )
				) }
			</div>
		);
	};

	const getDifferentVerses = ( version ) => {
		const renderVerse = ( verseIndex ) => {
			const verseNumber = useVirtualization
				? filteredVerses[ verseIndex ]
				: verseIndex;

			if ( ! useVirtualization && endVerse && startVerse ) {
				if ( verseNumber + 1 < startVerse || verseNumber >= endVerse ) {
					return null;
				}
			}

			return (
				<div
					className={ styles.singleReference }
					key={ verseNumber }
					ref={ isCurrentRef( verseNumber ) }
				>
					<VerseWrapper
						lang={ getLanguageFromVersion( version, book ) }
						book={ book }
						version={ version }
						chapter={ chapter }
						verse={ verseNumber + 1 }
						isCurrentRef={ !! isCurrentRef( verseNumber ) }
						columnIndex={ index }
					/>
				</div>
			);
		};

		// Use virtualization or regular map based on prop
		if ( useVirtualization ) {
			return (
				<div>
					<Title
						book={ book }
						chapter={ chapter }
						version={ version }
						customClickHandler={ customClickHandler }
						columnIndex={ index }
					/>
					<Virtuoso
						totalCount={ filteredVerses.length }
						itemContent={ renderVerse }
						useWindowScroll
						customScrollParent={
							typeof window !== 'undefined'
								? document.getElementById(
										'referenceWindow' + index
								  )
								: undefined
						}
					/>
				</div>
			);
		}

		return (
			<div>
				<Title
					book={ book }
					chapter={ chapter }
					version={ version }
					customClickHandler={ customClickHandler }
					columnIndex={ index }
				/>
				{ verseMap.map( ( verse, verseNumber ) =>
					renderVerse( verseNumber )
				) }
			</div>
		);
	};

	return (
		<div className={ styles.chapter }>
			{ version === 'All' ? (
				<SingleVerseView
					book={ book }
					chapter={ chapter }
					startVerse={ startVerse }
					version={ version }
				/>
			) : inSync ? (
				getSyncVerses()
			) : (
				getDifferentVerses( version )
			) }
		</div>
	);
};

Chapter.propTypes = {
	book: PropTypes.string.isRequired,
	chapter: PropTypes.number.isRequired,
	index: PropTypes.number.isRequired,
	useVirtualization: PropTypes.bool,
};
export default React.memo( Chapter );
