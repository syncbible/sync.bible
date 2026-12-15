// External
import { useEffect, useState, useMemo } from 'react';
import { useSelector, useDispatch } from 'react-redux';

// Internal
import {
	compareTwoReferences,
	calculateCommonWords,
} from '../../lib/reference';
import {
	fetchData,
	selectWord,
	setReferenceInfo,
	setReferenceInfoCompareWith,
	setReferenceInfoLimit,
	settingsChange,
} from '../../actions';
import { getBooks, getCompareChapters } from '../../lib/select-helpers';
import styles from './styles.module.scss';
import bible from '../../data/bible.js';
import Connections from './connections';
import WordStatsTable from '../word-stats-table';
import LimitControl from '../limit-control';
import { useTranslate } from '../../lib/i18n';
import activateOnKey from '../../lib/activate-on-key';

export default function Compare() {
	const [ compareAllChapters, setCompareAllChapters ] = useState( false );
	const [ sortBy, setSortBy ] = useState( 'significanceDesc' );
	const dispatch = useDispatch();
	const t = useTranslate();
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const isOriginalLoaded = useSelector(
		( state ) => 'undefined' !== typeof state.data.original
	);
	const isActiveTray = useSelector( ( state ) =>
		state.trays.includes( 'reference' )
	);
	const reference = useSelector( ( state ) => state.referenceInfo.reference );
	const referenceToCompareWith = useSelector(
		( state ) => state.referenceInfo.referenceToCompareWith
	);
	const overlap = useSelector( ( state ) => compareTwoReferences( state ) );
	const limit = useSelector( ( state ) => state.referenceInfo.limit );
	const data = useSelector( ( state ) => state.data );

	// Calculate word counts for both references
	const overlapWithCounts = useMemo( () => {
		if ( ! overlap || ! reference || ! referenceToCompareWith ) {
			return {};
		}

		const ref1Counts = calculateCommonWords( reference, data, limit ) || {};
		const ref2Counts =
			calculateCommonWords( referenceToCompareWith, data, limit ) || {};

		// Combine counts for overlapping words
		const combined = {};
		overlap.forEach( ( lemma ) => {
			combined[ lemma ] =
				( ref1Counts[ lemma ] || 0 ) + ( ref2Counts[ lemma ] || 0 );
		} );

		return combined;
	}, [ overlap, reference, referenceToCompareWith, data, limit ] );

	const addAllWords = () => {
		overlap.forEach( ( lemma ) => addWord( lemma ) );
	};
	const addWord = ( lemma ) => {
		dispatch(
			selectWord( {
				lemma,
				version: 'original',
			} )
		);
	};

	useEffect( () => {
		if ( isActiveTray ) {
			dispatch( fetchData( 'original' ) );
		}
	}, [ isActiveTray, dispatch ] );

	const getOverlap = () => {
		if ( ! overlap ) {
			return t( 'Loading...' );
		}

		if ( overlap.length === 0 ) {
			return t( 'No connections found' );
		}

		return (
			<div>
				<h3>
					{ t( 'Connections ({count}):', { count: overlap.length } ) }
				</h3>
				<div className={ styles.tableWrapper }>
					<WordStatsTable
						common={ overlapWithCounts }
						sort={ sortBy }
						setSort={ setSortBy }
					/>
				</div>
			</div>
		);
	};

	const compareAll = () => {
		dispatch( settingsChange( 'compareMode', true ) );
		setCompareAllChapters( true );
	};

	const bookChange = ( event ) => {
		dispatch(
			setReferenceInfoCompareWith( {
				book: event.target.value,
				chapter: 1,
				verse: 'all',
			} )
		);
	};

	const chapterChange = ( event ) => {
		dispatch(
			setReferenceInfoCompareWith( {
				...referenceToCompareWith,
				chapter: event.target.value,
				verse: 'all',
			} )
		);
	};

	const verseChange = ( event ) => {
		dispatch(
			setReferenceInfoCompareWith( {
				...referenceToCompareWith,
				verse: event.target.value,
			} )
		);
	};

	const getVerses = ( reference ) => {
		if ( reference && reference.book && reference.chapter ) {
			const bookNumber = bible.getBookId( reference.book );
			const numberOfVerses =
				bible.Data.verses[ bookNumber - 1 ][ reference.chapter - 1 ];
			const verses = [];
			for ( var i = 0; i < numberOfVerses; i++ ) {
				verses.push( i );
			}
			const versesJSX = verses.map( ( key ) => {
				return <option key={ key }>{ key + 1 }</option>;
			} );
			versesJSX.unshift(
				<option key="all" value="all">
					{ t( 'All' ) }
				</option>
			);
			return versesJSX;
		}

		return <option>-</option>;
	};

	const compareBookChange = ( event ) => {
		dispatch(
			setReferenceInfo( {
				book: event.target.value,
				chapter: 1,
				verse: 'all',
			} )
		);
	};

	const compareChapterChange = ( event ) => {
		dispatch(
			setReferenceInfo( {
				...reference,
				chapter: event.target.value,
				verse: 'all',
			} )
		);
	};

	const compareVerseChange = ( event ) => {
		dispatch(
			setReferenceInfo( { ...reference, verse: event.target.value } )
		);
	};

	if ( ! isOriginalLoaded ) {
		return (
			<div className={ styles.compare }>
				<p>{ t( 'Loading original texts...' ) }</p>
			</div>
		);
	}

	/*
	// Commented out unused code
	const allChapters = ''; // bible.Data.books.map( ( book, id ) => {
		// <h3>All chapters</h3>
		// return bible.Data.verses[ id ].map( ( numberOfChapters, chapter ) => {
		// 	const parameters = {
		// 		referenceInfo: {
		// 			reference,
		// 			referenceToCompareWith: {
		// 				book: book[0],
		// 				chapter: chapter,
		// 			},
		// 			limit
		// 		},
		// 		data
		// 	};
		// 	const comparisonData = compareTwoReferences( parameters );
		// 	if ( comparisonData.length ) {
		// 		return (
		// 			<div key={ id + chapter }>{ book[ 0 ] + ' ' + ( chapter + 1 ) }: { comparisonData.length }</div>
		// 		);
		// 	}
		// } );
	// } );
	*/

	if ( compareAllChapters ) {
		return <Connections close={ () => setCompareAllChapters( false ) } />;
	}

	return (
		<div className={ styles.compare }>
			<div className={ styles.statsReferenceWrapper }>
				<div className={ styles.statsReference }>
					<select
						className={ styles.compareWithBook }
						name="compareWithBook"
						onChange={ compareBookChange }
						value={ reference ? reference.book : '' }
					>
						{ getBooks( interfaceLanguage, t ) }
					</select>
					<select
						name="compareWithChapter"
						onChange={ compareChapterChange }
						value={ reference ? reference.chapter : '' }
					>
						{ getCompareChapters( reference, t ) }
					</select>
					<select
						name="compareWithVerses"
						onChange={ compareVerseChange }
						value={ reference ? reference.verse : '' }
					>
						{ getVerses( reference ) }
					</select>
				</div>
			</div>
			<h3 className={ styles.h3 }>{ t( 'compare with' ) }</h3>
			<div className={ styles.statsReferenceWrapper }>
				<div className={ styles.statsReference }>
					<select
						className={ styles.compareWithBook }
						name="book"
						onChange={ bookChange }
						value={
							referenceToCompareWith
								? referenceToCompareWith.book
								: ''
						}
					>
						{ getBooks( interfaceLanguage, t ) }
					</select>
					<select
						name="chapter"
						onChange={ chapterChange }
						value={
							referenceToCompareWith
								? referenceToCompareWith.chapter
								: ''
						}
					>
						{ getCompareChapters( referenceToCompareWith, t ) }
					</select>
					<select
						name="verses"
						onChange={ verseChange }
						value={
							referenceToCompareWith
								? referenceToCompareWith.verse
								: ''
						}
					>
						{ getVerses( referenceToCompareWith ) }
					</select>
				</div>
			</div>
			<LimitControl
				limit={ limit }
				onChange={ ( value ) =>
					dispatch( setReferenceInfoLimit( value ) )
				}
			/>
			<div className={ styles.statsResults }>{ getOverlap() }</div>
			<div className={ styles.chapterTray }>
				{ overlap && overlap.length > 0 && (
					<button
						className={ styles.selectAllButton }
						onClick={ addAllWords }
					>
						{ t( 'Select all words' ) }
					</button>
				) }
			</div>
			<a
				className={ styles.compareAllLink }
				onClick={ compareAll }
				onKeyDown={ activateOnKey( compareAll ) }
				role="button"
				tabIndex={ 0 }
			>
				{ t( 'Compare all chapters' ) }
			</a>
		</div>
	);
}
