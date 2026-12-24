// External
import React, { useState, useMemo, useRef } from 'react';
import { useSelector, useDispatch, shallowEqual } from 'react-redux';
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import { goToReferenceAction } from '../../actions';
import bible from '../../data/bible.js';
import styles from './styles.module.scss';
import {
	getReferenceFromSearchResult,
	getGroupedResults,
	getCombinedResults,
} from '../../lib/reference';
import CopyToClipboard from '../copy-to-clipboard';
import ExpandedSearchResults from '../expanded-search-results';
import InlineResultsToggle from '../inline-results-toggle';
import { getReferenceStringByGroup, getCountedResults } from './utils';
import { useTranslate } from '../../lib/i18n';
import activateOnKey from '../../lib/activate-on-key';

const SortGroupResults = ( {
	type = null,
	version,
	strongsNumber,
	initialGroup,
	initialSort,
	allowPreview,
	supportsWord,
	supportsStrongs = false,
	results = null,
	minCountToShow = 1,
	precomputedResults = null,
	showCountBars = true,
	canCopy = false,
	buttons,
} ) => {
	const resultsRef = useRef( null );
	const dispatch = useDispatch();
	const t = useTranslate();
	const [ group, setGroup ] = useState( initialGroup );
	const [ sort, setSort ] = useState( initialSort );

	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const _list = useSelector( ( state ) => {
		if ( type && strongsNumber && version ) {
			return state.list.find(
				( { listType, data } ) =>
					listType === 'word' &&
					data.lemma === strongsNumber &&
					data.version === version
			);
		} else if ( type ) {
			// This for for all results of a certain type, e.g. word.
			return state.list.filter( ( { listType } ) => listType === type );
		}
		return state.list;
	}, shallowEqual );

	// Determine which code path we're using
	const useDirectResults = !! results;
	const useListResults = ! results && type && strongsNumber && version;
	const useCombinedResults =
		! results && ! ( type && strongsNumber && version );

	// Branch 1: Direct results
	const directGroupedResults = useMemo(
		() =>
			useDirectResults
				? getGroupedResults( results, group, sort, interfaceLanguage )
				: null,
		[ useDirectResults, results, group, sort, interfaceLanguage ]
	);
	const directCountedResults = useMemo(
		() =>
			directGroupedResults
				? getCountedResults( directGroupedResults, group )
				: null,
		[ directGroupedResults, group ]
	);

	// Branch 2: List results
	const listGroupedResults = useMemo(
		() =>
			useListResults
				? getGroupedResults(
						_list.results,
						group,
						sort,
						interfaceLanguage
				  )
				: null,
		[ useListResults, _list, group, sort, interfaceLanguage ]
	);
	const listCountedResults = useMemo(
		() =>
			listGroupedResults
				? getCountedResults( listGroupedResults, group )
				: null,
		[ listGroupedResults, group ]
	);

	// Branch 3: Combined results
	const _results = useMemo(
		() =>
			useCombinedResults
				? precomputedResults || _list.map( ( { results } ) => results )
				: null,
		[ useCombinedResults, precomputedResults, _list ]
	);
	const combinedResultsData = useMemo( () => {
		if ( ! useCombinedResults || ! _results ) return null;

		// Get all combined results (no grouping) for total count
		const allCombinedResults = getCombinedResults( _results );

		// Get combined results WITH initial grouping to collapse duplicates within same verse/chapter/book
		// This is necessary because otherwise if a passage contains lots of instances of the same word
		// it would be counted as significant. We need to combine the results by group before grouping them again.
		const combinedResultsGrouped = getCombinedResults( _results, group );

		// Apply sorting and final grouping
		const sortedGroupedResults = getGroupedResults(
			combinedResultsGrouped,
			group,
			sort,
			interfaceLanguage
		);

		return {
			totalCount: allCombinedResults.length,
			groupedResults: sortedGroupedResults,
		};
	}, [ useCombinedResults, _results, group, sort, interfaceLanguage ] );
	const combinedCountedResults = useMemo(
		() =>
			combinedResultsData
				? getCountedResults( combinedResultsData.groupedResults, group )
				: null,
		[ combinedResultsData, group ]
	);

	// Select the appropriate results based on which path we're using
	let totalResultsCount, countedResults, selectedResultsGrouped;
	if ( useDirectResults ) {
		totalResultsCount = results.length;
		countedResults = directCountedResults;
		selectedResultsGrouped = directGroupedResults;
	} else if ( useListResults ) {
		totalResultsCount = _list.results.length;
		countedResults = listCountedResults;
		selectedResultsGrouped = listGroupedResults;
	} else {
		totalResultsCount = combinedResultsData?.totalCount;
		countedResults = combinedCountedResults;
		selectedResultsGrouped = combinedResultsData?.groupedResults;
	}

	const groupSelector = (
		<div>
			<label>{ t( 'Group by' ) }</label>
			<select
				className={ styles.select }
				value={ group }
				onChange={ ( event ) => setGroup( event.target.value ) }
			>
				<option value="book">{ t( 'book' ) }</option>
				<option value="chapter">{ t( 'chapter' ) }</option>
				<option value="verse">{ t( 'verse' ) }</option>
				{ supportsWord && (
					<option value="word">{ t( 'word' ) }</option>
				) }
				{ supportsWord && (
					<option value="morph">{ t( 'morph' ) }</option>
				) }
				{ supportsStrongs && (
					<option value="strongs">{ t( 'strongs' ) }</option>
				) }
			</select>
		</div>
	);

	const sortSelector = (
		<div>
			<label>{ t( 'Sort by' ) }</label>
			<select
				className={ styles.select }
				value={ sort }
				onChange={ ( event ) => setSort( event.target.value ) }
			>
				<option value="reference">{ t( 'Reference' ) }</option>
				<option value="desc">{ t( 'Descending' ) } ↓</option>
				<option value="asc">{ t( 'Ascending' ) } ↑</option>
			</select>
		</div>
	);

	if ( ! selectedResultsGrouped ) {
		return null;
	}

	const getBookName = ( book ) =>
		( interfaceLanguage &&
			bible.getTranslatedBookName( book, interfaceLanguage ) ) ||
		book;

	const getLabel = ( result ) => {
		if ( group === 'morph' ) {
			return result.word && result.word[ 2 ];
		}
		if ( group === 'word' ) {
			// Combine Strong's number and word (Hebrew/Greek)
			const word = result.word && result.word[ 0 ];
			const strongsNum = result.strongsNumber;
			if ( strongsNum && word ) {
				return `${ strongsNum } ${ word }`;
			}
			return word || strongsNum;
		}
		if ( group === 'strongs' ) {
			return result.strongsNumber;
		}
		if ( group === 'book' ) {
			if ( Array.isArray( result ) ) {
				return getBookName( result[ 0 ] );
			}
		}
		if ( group === 'chapter' ) {
			if ( Array.isArray( result ) ) {
				return getBookName( result[ 0 ] ) + ' ' + result[ 1 ];
			}
		}
		if ( group === 'verse' ) {
			if ( Array.isArray( result ) ) {
				return (
					getBookName( result[ 0 ] ) +
					' ' +
					result[ 1 ] +
					':' +
					result[ 2 ]
				);
			}
		}

		return result;
	};

	const getReference = ( result ) => {
		let referenceString;
		if ( group === 'word' || group === 'morph' || group === 'strongs' ) {
			referenceString = result[ 0 ].reference;
		} else {
			const reference = result[ 0 ];
			if ( reference ) {
				referenceString =
					reference[ 0 ] +
					'.' +
					( reference[ 1 ] || 1 ) +
					'.' +
					( reference[ 2 ] || 1 );
			}
		}

		return getReferenceFromSearchResult( referenceString );
	};

	return (
		<div className={ styles.sortGroupResults } ref={ resultsRef }>
			<fieldset>
				{ groupSelector }
				{ sortSelector }
			</fieldset>

			{ selectedResultsGrouped.length > 0 && group === 'verse' && (
				<InlineResultsToggle />
			) }
			{ canCopy && selectedResultsGrouped.length > 0 && (
				<span className={ styles.copyResults }>
					<CopyToClipboard textToCopy={ resultsRef } />
				</span>
			) }
			{ buttons }

			{ Object.keys( selectedResultsGrouped ).map( ( result, index ) => {
				const referenceString = getReferenceStringByGroup(
					selectedResultsGrouped[ result ][ 0 ],
					group
				);

				// Don't output verse that only have one word in.
				if ( countedResults[ referenceString ] < minCountToShow ) {
					return null;
				}
				// For word/morph/strongs groups, always extract label from first result
				// to preserve original case (since grouping key may be normalized)
				const shouldExtractLabel =
					group === 'word' ||
					group === 'morph' ||
					group === 'strongs';
				const label =
					Array.isArray( selectedResultsGrouped ) ||
					shouldExtractLabel
						? getLabel( selectedResultsGrouped[ result ][ 0 ] )
						: result;
				const percent = Math.round(
					( countedResults[ referenceString ] / totalResultsCount ) *
						100
				);
				const reference = getReference(
					selectedResultsGrouped[ result ]
				);

				const goToResult = () => {
					if ( reference ) {
						dispatch( goToReferenceAction( reference ) );
					}
				};

				const title = t( '{count} of type / {total} total', {
					count: selectedResultsGrouped[ result ].length,
					total: countedResults[ referenceString ],
				} );
				return (
					<div
						key={ index }
						className={ styles.sortGroupResult }
						title={ title }
					>
						{ showCountBars && (
							<span
								className={ classnames(
									styles.sortGroupResultCount,
									strongsNumber
								) }
								style={ { width: percent + '%' } }
							></span>
						) }
						<a
							className={ styles.sortGroupResultText }
							onClick={ goToResult }
							onKeyDown={ activateOnKey( goToResult ) }
							role="button"
							tabIndex={ 0 }
						>
							{ label }{ ' ' }
							<span className={ styles.sortGroupResultNumber }>
								({ countedResults[ referenceString ] }
								{ percent > 1 && ' - ' + percent + '%' })
							</span>
						</a>
						{ allowPreview && group === 'verse' && (
							<ExpandedSearchResults
								book={ reference.book }
								chapter={ parseInt( reference.chapter ) }
								verse={ parseInt( reference.verse ) }
							/>
						) }
					</div>
				);
			} ) }
		</div>
	);
};

SortGroupResults.propTypes = {
	type: PropTypes.string,
	version: PropTypes.string,
	strongsNumber: PropTypes.string,
	initialGroup: PropTypes.string.isRequired,
	initialSort: PropTypes.string.isRequired,
	allowPreview: PropTypes.bool,
	supportsWord: PropTypes.bool,
	supportsStrongs: PropTypes.bool,
	results: PropTypes.array,
	minCountToShow: PropTypes.number,
	precomputedResults: PropTypes.array,
	showCountBars: PropTypes.bool,
	// Whether to have an icon that copies the results.
	canCopy: PropTypes.bool,
	// More icons to show beside it.
	buttons: PropTypes.node,
};

const MemoizedSortGroupResults = React.memo( SortGroupResults );
MemoizedSortGroupResults.displayName = 'SortGroupResults';

export default MemoizedSortGroupResults;
