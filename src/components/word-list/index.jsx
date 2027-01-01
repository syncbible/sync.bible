// External
import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Virtuoso } from 'react-virtuoso';
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import bible from '../../data/bible.js';
import { fetchData, getResultsForWord, runSearch } from '../../actions';
import {
	getNumberOfVerses,
	getReferenceFromSearchResult,
	getWords,
	mapVersionToData,
	sortReferences,
} from '../../lib/reference';
import {
	getVersesToReveal,
	getWordListMatches,
	getWordListRows,
} from '../../lib/word-list-rows';
import {
	getItemLabel,
	getSearchUses,
	isSearchItem,
	parseSearchItem,
} from '../../lib/search-list';
import { getSearchResults } from '../search/utils';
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
 * Lists every verse that uses a word or is found by a search, or any of
 * several of them.
 *
 * Each verse is listed once. With several (synced) columns, every column's
 * version of it is shown side by side.
 */
const WordList = ( { word, columns } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const [ scrollParent, setScrollParent ] = useState( null );
	// Hidden verses the reader has chosen to show.
	const [ revealed, setRevealed ] = useState( [] );
	useEffect( () => setRevealed( [] ), [ word ] );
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
	const combineReferences = useSelector(
		( state ) => state.settings.combineReferences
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

	const strongsNumbers = useMemo(
		() => getWords( word ).filter( ( item ) => ! isSearchItem( item ) ),
		[ word ]
	);
	const searches = useMemo(
		() =>
			getWords( word )
				.filter( isSearchItem )
				.map( ( item ) => ( { item, terms: parseSearchItem( item ) } ) ),
		[ word ]
	);
	// Each search is run once, in its own version. The search tray may have
	// run it already.
	const searchResults = useSelector(
		( state ) =>
			searches.map( ( { terms } ) =>
				getSearchResults( state.searchResults, terms )
			),
		shallowEqual
	);
	const searchesToRun = searches
		.filter( ( search, index ) => ! searchResults[ index ] )
		.map( ( { item } ) => item )
		.join( ' ' );

	useEffect( () => {
		getWords( searchesToRun ).forEach( ( item ) =>
			dispatch( runSearch( parseSearchItem( item ) ) )
		);
	}, [ searchesToRun, dispatch ] );

	const allLoaded = keysToFetch === '' && searchesToRun === '';

	// Every use of the words, per column, in Bible order.
	const columnResults = useMemo(
		() =>
			columnsData.map( ( versionData ) =>
				isLoaded( versionData )
					? strongsNumbers
							.flatMap( ( strongsNumber ) =>
								getResultsForWord(
									versionData,
									strongsNumber
								).map( ( result ) => ( {
									...result,
									word: strongsNumber,
								} ) )
							)
							.sort( sortReferences )
					: null
			),
		[ columnsData, strongsNumbers ]
	);

	// The verses that use the words, each listed once: with more than one
	// word, those using any of them or only those using more than one,
	// following the "Combine references" setting.
	const matches = useMemo( () => {
		if ( ! allLoaded ) {
			return null;
		}

		return getWordListMatches(
			[
				...columnResults.flat(),
				...searches.flatMap( ( { item }, index ) =>
					getSearchUses( item, searchResults[ index ] )
				),
			],
			getWords( word ).length,
			combineReferences
		);
	}, [
		allLoaded,
		columnResults,
		searches,
		searchResults,
		word,
		combineReferences,
	] );

	// The matches plus the verse before and after each one, within its
	// chapter, and the verses revealed.
	const rows = useMemo(
		() =>
			matches && getWordListRows( matches, revealed, getNumberOfVerses ),
		[ matches, revealed ]
	);

	const firstColumnIndex = columns[ 0 ].index;
	// Every word can be removed from a list, leaving the column empty.
	const hasWords = getWords( word ).length > 0;

	const getEmptyMessage = () => {
		const isOverlap =
			getWords( word ).length > 1 && combineReferences !== 'all';
		if ( searches.length > 0 ) {
			return isOverlap
				? t( 'No verses match more than one of these: {items}.', {
						items: getWords( word )
							.map( getItemLabel )
							.join( ', ' ),
				  } )
				: t( 'No results.' );
		}
		return t(
			isOverlap
				? 'No verses use more than one of {word} in {version}.'
				: 'No uses of {word} in {version}.',
			{
				word,
				version: columns.map( ( { version } ) => version ).join( ', ' ),
			}
		);
	};

	// A "…" row standing for verses that aren't shown. Clicking it shows 3 more
	// of them: those nearest the verse after it, or with fromStart those
	// nearest the verse before it.
	const renderHiddenVerses = ( gap ) => (
		<div className={ referenceStyles.singleReference }>
			{ columns.map( ( { version, index } ) => (
				<div
					key={ index }
					className={ classnames(
						referenceStyles.verseWrapper,
						styles.gap
					) }
					dir={
						bible.isRtlVersion( version, gap.book ) ? 'rtl' : 'ltr'
					}
				>
					<div className={ referenceStyles.helpers } />
					<a
						className={ referenceStyles.verse }
						href="#"
						onClick={ ( event ) => {
							event.preventDefault();
							setRevealed( [
								...revealed,
								...getVersesToReveal( gap ),
							] );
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
			rowIndex > 0 &&
			getReferenceFromSearchResult( rows[ rowIndex - 1 ] );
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
		const hasHiddenBefore = verse > firstHidden;
		const lastVerse = getNumberOfVerses( { book, chapter } );
		const hasHiddenAfter = isLastInChapter && verse < lastVerse;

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
				{ hasHiddenBefore &&
					renderHiddenVerses( {
						book,
						chapter,
						from: firstHidden,
						to: verse - 1,
					} ) }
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
					renderHiddenVerses( {
						book,
						chapter,
						from: verse + 1,
						to: lastVerse,
						fromStart: true,
					} ) }
			</div>
		);
	};

	return (
		<div
			id={ 'referenceWindow' + firstColumnIndex }
			className={ referenceStyles.reference }
			data-text
			tabIndex={ 0 }
			ref={ setScrollParent }
		>
			<style>
				{ strongsNumbers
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
				{ ! rows && hasWords && (
					<p className={ styles.message }>{ t( 'Loading…' ) }</p>
				) }
				{ rows && rows.length === 0 && hasWords && (
					<p className={ styles.message }>
						{ getEmptyMessage() }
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
