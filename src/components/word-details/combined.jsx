// External
import React, { useState, useMemo, useRef } from 'react';
import { useSelector, shallowEqual } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import Collapsible from '../collapsible';
import SortGroupResults from '../sort-group-results';
import { getCombinedResults } from '../../lib/reference';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import { useTranslate } from '../../lib/i18n';
import JoinInner from '../svg/join-inner';
import styles from './styles.module.scss';

const CombinedResults = ( { type } ) => {
	const t = useTranslate();
	const [ open, setOpen ] = useState( false );
	const collapsibleRef = useRef( null );
	const textToCopy = useRef( null );
	const words = useSelector(
		( state ) => state.list.filter( ( { listType } ) => listType === type ),
		// The filter makes a new array each time, so compare its items, or
		// this re-renders on every store update.
		shallowEqual
	);

	// Scroll into view when this panel is opened
	useScrollIntoView( collapsibleRef, open );

	// Compute combined results once here and check if there's displayable content
	// Pass the precomputed results to SortGroupResults to avoid duplicate computation
	const precomputedData = useMemo( () => {
		if ( words.length < 2 ) {
			return null;
		}

		const _results = words.map( ( { results } ) => results );
		const combined = getCombinedResults( _results, 'verse' );

		// Count occurrences to check if any reference appears at least twice (minCountToShow = 2)
		const referenceCounts = {};
		combined.forEach( ( ref ) => {
			referenceCounts[ ref ] = ( referenceCounts[ ref ] || 0 ) + 1;
		} );

		const hasDisplayable = Object.values( referenceCounts ).some(
			( count ) => count >= 2
		);

		return hasDisplayable ? _results : null;
	}, [ words ] );

	if ( ! precomputedData ) {
		return null;
	}

	return (
		<Collapsible
			ref={ collapsibleRef }
			open={ open }
			onToggle={ () => setOpen( ! open ) }
			className="collapse"
			textToCopy={ textToCopy }
			header={ <div>{ t( 'Combined' ) }</div> }
		>
			<div className={ styles.tabs }>
				<span className={ styles.singleTab } aria-hidden="true">
					<JoinInner />
				</span>
			</div>
			<div ref={ textToCopy }>
				<SortGroupResults
					type={ type }
					initialGroup="verse"
					initialSort="desc"
					allowPreview={ true }
					minCountToShow={ 2 }
					precomputedResults={ precomputedData }
				/>
			</div>
		</Collapsible>
	);
};

CombinedResults.propTypes = {
	type: PropTypes.string.isRequired,
};

export default React.memo( CombinedResults );
