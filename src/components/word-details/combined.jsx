// External
import React, { useState, useMemo, useRef } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import Collapsible from '../collapsible';
import SortGroupResults from '../sort-group-results';
import { getCombinedResults } from '../../lib/reference';
import {
	getMapAddress,
	getWordsMapAddress,
} from '../../map/links';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import { useTranslate } from '../../lib/i18n';
import { goToWordAction } from '../../actions';
import { createSearchItem } from '../../lib/search-list';
import CombineReferencesToggle from '../combine-references-toggle';
import styles from './styles.module.scss';

const CombinedResults = ( { type } ) => {
	const t = useTranslate();
	const [ open, setOpen ] = useState( false );
	const collapsibleRef = useRef( null );
	const dispatch = useDispatch();
	const combineReferences = useSelector(
		( state ) => state.settings.combineReferences
	);
	const words = useSelector(
		( state ) => state.list.filter( ( { listType } ) => listType === type ),
		// The filter makes a new array each time, so compare its items, or
		// this re-renders on every store update.
		shallowEqual
	);

	const versions = useSelector(
		( state ) => state.reference.map( ( { version } ) => version ),
		shallowEqual
	);

	// Scroll into view when this panel is opened
	useScrollIntoView( collapsibleRef, open );

	// Compute combined results once here and check whether any reference is
	// in more than one panel. Pass the results to SortGroupResults to avoid
	// computing them twice.
	const combinedData = useMemo( () => {
		if ( words.length < 2 ) {
			return null;
		}

		const _results = words.map( ( { results } ) => results );
		const combined = getCombinedResults( _results, 'verse' );

		const referenceCounts = {};
		combined.forEach( ( ref ) => {
			referenceCounts[ ref ] = ( referenceCounts[ ref ] || 0 ) + 1;
		} );

		const hasOverlap = Object.values( referenceCounts ).some(
			( count ) => count >= 2
		);

		return { results: _results, hasOverlap };
	}, [ words ] );

	if ( ! combinedData ) {
		return null;
	}

	const showAll = combineReferences === 'all';
	const combineToggle = (
		<CombineReferencesToggle className={ styles.combineReferences } />
	);

	return (
		<Collapsible
			ref={ collapsibleRef }
			open={ open }
			onToggle={ () => setOpen( ! open ) }
			className="collapse"
			{ ...( type === 'bookmark' && {
				mapAddress: getMapAddress(
					words.map( ( { data } ) => data.reference ),
					versions
				),
				mapTitle: t( 'Show these verses on the map' ),
			} ) }
			{ ...( type === 'word' && {
				mapAddress: getWordsMapAddress(
					[ ...new Set( words.map( ( { data } ) => data.lemma ) ) ],
					'venn'
				),
				mapTitle: t( 'Show these words in a Venn diagram' ),
				onShowWordList: () =>
					dispatch(
						goToWordAction(
							words.map( ( { data } ) => data.lemma ).join( ' ' )
						)
					),
				showWordListTitle: showAll
					? t( 'Show all uses of these words in the main panel' )
					: t(
							'Show verses using more than one of these words in the main panel'
					  ),
				wordListMode: 'replace',
			} ) }
			{ ...( type === 'search' && {
				onShowWordList: () =>
					dispatch(
						goToWordAction(
							words
								.map( ( { data } ) => createSearchItem( data ) )
								.join( ' ' )
						)
					),
				showWordListTitle: showAll
					? t( 'Show all results of these searches in the main panel' )
					: t(
							'Show verses in more than one of these searches in the main panel'
					  ),
				wordListMode: 'replace',
			} ) }
			header={ <div>{ t( 'Combined' ) }</div> }
		>
			{ showAll || combinedData.hasOverlap ? (
				<SortGroupResults
					type={ type }
					initialGroup="verse"
					initialSort="desc"
					allowPreview={ true }
					minCountToShow={ showAll ? 1 : 2 }
					precomputedResults={ combinedData.results }
					showCountBars={ false }
					canCopy={ true }
					buttons={ combineToggle }
				/>
			) : (
				<>
					{ combineToggle }
					<p>{ t( 'No references are in more than one panel.' ) }</p>
				</>
			) }
		</Collapsible>
	);
};

CombinedResults.propTypes = {
	type: PropTypes.string.isRequired,
};

export default React.memo( CombinedResults );
