// External
import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Virtuoso } from 'react-virtuoso';
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import bible from '../../data/bible.js';
import {
	fetchData,
	getResultsForWord,
	goToReferenceAction,
} from '../../actions';
import {
	getNumberOfVerses,
	getReferenceFromSearchResult,
	getWords,
	mapVersionToData,
	sortReferences,
} from '../../lib/reference';
import { getHighlight } from '../strongs-color';
import Title from '../reference/title';
import VerseWrapper from '../reference/verse-wrapper';
import referenceStyles from '../reference/styles.module.scss';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

function getLanguageFromVersion( version, book ) {
	if ( version === 'original' ) {
		return bible.Data.otBooks.indexOf( book ) > -1 ? 'hbo' : 'grc';
	}
	return bible.Data.supportedVersions[ version ]?.language || 'en';
}

// Matches $total-column-width in _dimensions.scss.
const TOTAL_COLUMN_WIDTH = 710;

const isLoaded = ( versionData ) =>
	!! versionData && Object.keys( versionData ).length > 0;

/**
 * Lists every verse that uses a word, or any of several words.
 *
 * With one column, every use is listed in that column's version. With several
 * (synced) columns, each verse is listed once with every column's version of
 * it side by side.
 */
const WordList = ( { word, columns } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const [ scrollParent, setScrollParent ] = useState( null );
	const dataKeys = columns.map( ( { version } ) =>
		mapVersionToData( null, version )
	);
	const columnsData = useSelector(
		( state ) => dataKeys.map( ( key ) => state.data[ key ] ),
		shallowEqual
	);
	const highlightWordsWith = useSelector(
		( state ) => state.settings.highlightWordsWith
	);
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	const keysToFetch = dataKeys
		.filter( ( key, index ) => ! isLoaded( columnsData[ index ] ) )
		.join( ',' );

	useEffect( () => {
		keysToFetch
			.split( ',' )
			.filter( Boolean )
			.forEach( ( key ) => dispatch( fetchData( key ) ) );
	}, [ keysToFetch, dispatch ] );

	const allLoaded = keysToFetch === '';

	// Every use of the words, per column, in Bible order.
	const columnResults = useMemo(
		() =>
			columnsData.map( ( versionData ) =>
				isLoaded( versionData )
					? getWords( word )
							.flatMap( ( strongsNumber ) =>
								getResultsForWord( versionData, strongsNumber )
							)
							.sort( sortReferences )
					: null
			),
		[ columnsData, word ]
	);

	// The verses that use the word: every use for one column, each verse once
	// for several.
	const matches = useMemo( () => {
		if ( ! allLoaded ) {
			return null;
		}

		if ( columns.length === 1 ) {
			return columnResults[ 0 ].map( ( { reference } ) => reference );
		}

		const uniqueReferences = new Set();
		columnResults.forEach( ( results ) =>
			results.forEach( ( { reference } ) =>
				uniqueReferences.add( reference )
			)
		);
		return [ ...uniqueReferences ]
			.map( ( reference ) => ( { reference } ) )
			.sort( sortReferences )
			.map( ( { reference } ) => reference );
	}, [ allLoaded, columns.length, columnResults ] );

	// The matches plus the verse before and after each one, within its chapter.
	const rows = useMemo( () => {
		if ( ! matches ) {
			return null;
		}

		const matchSet = new Set( matches );
		const shown = new Set();
		const result = [];
		const addContext = ( book, chapter, verse ) => {
			const reference = book + '.' + chapter + '.' + verse;
			if (
				verse < 1 ||
				verse > getNumberOfVerses( { book, chapter } ) ||
				matchSet.has( reference ) ||
				shown.has( reference )
			) {
				return;
			}
			shown.add( reference );
			result.push( reference );
		};

		matches.forEach( ( reference, index ) => {
			const { book, chapter, verse } =
				getReferenceFromSearchResult( reference );
			const chapterNumber = parseInt( chapter, 10 );
			const verseNumber = parseInt( verse, 10 );

			if ( ! shown.has( reference ) ) {
				addContext( book, chapterNumber, verseNumber - 1 );
			}
			shown.add( reference );
			result.push( reference );

			// Repeated uses of a verse are listed together, so add the following
			// verse after the last of them.
			if ( matches[ index + 1 ] !== reference ) {
				addContext( book, chapterNumber, verseNumber + 1 );
			}
		} );

		return result;
	}, [ matches ] );

	const firstColumnIndex = columns[ 0 ].index;

	// A "…" row standing for verses that aren't shown. Clicking it opens the
	// first of them.
	const renderHiddenVerses = ( book, chapter, verse ) => (
		<div className={ referenceStyles.singleReference }>
			{ columns.map( ( { version, index } ) => (
				<div
					key={ index }
					className={ classnames(
						referenceStyles.verseWrapper,
						styles.gap
					) }
					dir={ bible.isRtlVersion( version, book ) ? 'rtl' : 'ltr' }
				>
					<div className={ referenceStyles.helpers } />
					<a
						className={ referenceStyles.verse }
						href="#"
						onClick={ ( event ) => {
							event.preventDefault();
							dispatch(
								goToReferenceAction(
									{ book, chapter, verse },
									index
								)
							);
						} }
					>
						…
					</a>
				</div>
			) ) }
		</div>
	);

	const renderRow = ( rowIndex ) => {
		const reference = getReferenceFromSearchResult( rows[ rowIndex ] );
		const previous =
			rowIndex > 0 && getReferenceFromSearchResult( rows[ rowIndex - 1 ] );
		const next =
			rowIndex < rows.length - 1 &&
			getReferenceFromSearchResult( rows[ rowIndex + 1 ] );
		const { book } = reference;
		const chapter = parseInt( reference.chapter, 10 );
		const verse = parseInt( reference.verse, 10 );
		const isSameChapter = ( other ) =>
			other &&
			other.book === book &&
			parseInt( other.chapter, 10 ) === chapter;
		const isFirstInChapter = ! isSameChapter( previous );
		const isLastInChapter = ! isSameChapter( next );
		// The first verse hidden before this one: the start of the chapter, or
		// the verse after the previous one shown.
		const firstHidden = isFirstInChapter
			? 1
			: parseInt( previous.verse, 10 ) + 1;
		const hiddenBefore = verse > firstHidden ? firstHidden : null;
		const hasHiddenAfter =
			isLastInChapter && verse < getNumberOfVerses( { book, chapter } );

		return (
			<div>
				{ isFirstInChapter && (
					<div className={ referenceStyles.chapterColumn }>
						{ columns.map( ( { version, index } ) => (
							<Title
								key={ index }
								book={ book }
								chapter={ chapter }
								version={ version }
								columnIndex={ index }
							/>
						) ) }
					</div>
				) }
				{ hiddenBefore &&
					renderHiddenVerses( book, chapter, hiddenBefore ) }
				<div className={ referenceStyles.singleReference }>
					{ columns.map( ( { version, index } ) => (
						<VerseWrapper
							key={ index }
							lang={ getLanguageFromVersion(
								version,
								reference.book
							) }
							book={ reference.book }
							version={ version }
							chapter={ chapter }
							verse={ verse }
							columnIndex={ index }
						/>
					) ) }
				</div>
				{ hasHiddenAfter &&
					renderHiddenVerses( book, chapter, verse + 1 ) }
			</div>
		);
	};

	return (
		<div
			id={ 'referenceWindow' + firstColumnIndex }
			className={ referenceStyles.reference }
			ref={ setScrollParent }
		>
			<style>
				{ getWords( word )
					.map( ( strongsNumber ) =>
						getHighlight(
							strongsNumber,
							highlightWordsWith,
							strongsObjectWithFamilies
						)
					)
					.join( '' ) }
			</style>
			<div
				className={ styles.wordList }
				style={ { maxWidth: columns.length * TOTAL_COLUMN_WIDTH } }
			>
				{ ! rows && <p className={ styles.message }>{ t( 'Loading…' ) }</p> }
				{ rows && rows.length === 0 && (
					<p className={ styles.message }>
						{ t( 'No uses of {word} in {version}.', {
							word,
							version: columns
								.map( ( { version } ) => version )
								.join( ', ' ),
						} ) }
					</p>
				) }
				{ rows && rows.length > 0 && scrollParent && (
					<Virtuoso
						totalCount={ rows.length }
						itemContent={ renderRow }
						customScrollParent={ scrollParent }
					/>
				) }
			</div>
		</div>
	);
};

WordList.propTypes = {
	word: PropTypes.string.isRequired,
	columns: PropTypes.arrayOf(
		PropTypes.shape( {
			version: PropTypes.string.isRequired,
			index: PropTypes.number.isRequired,
		} )
	).isRequired,
};

export default React.memo( WordList );
