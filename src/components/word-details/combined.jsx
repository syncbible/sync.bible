// External
import React, { useState, useMemo, useRef } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import Collapsible from '../collapsible';
import SortGroupResults from '../sort-group-results';
import { getCombinedResults } from '../../lib/reference';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import { useTranslate } from '../../lib/i18n';
import { goToWordAction, settingsChange } from '../../actions';
import activateOnKey from '../../lib/activate-on-key';
import JoinFull from '../svg/join-full';
import JoinInner from '../svg/join-inner';
import styles from './styles.module.scss';

const CombinedResults = ( { type } ) => {
	const t = useTranslate();
	const [ open, setOpen ] = useState( false );
	const collapsibleRef = useRef( null );
	const textToCopy = useRef( null );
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
	const toggleCombineReferences = () =>
		dispatch(
			settingsChange( 'combineReferences', showAll ? 'overlap' : 'all' )
		);

	return (
		<Collapsible
			ref={ collapsibleRef }
			open={ open }
			onToggle={ () => setOpen( ! open ) }
			className="collapse"
			textToCopy={ textToCopy }
			{ ...( type === 'word' && {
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
			header={ <div>{ t( 'Combined' ) }</div> }
		>
			<div className={ styles.tabs }>
				<a
					className={ styles.singleTab }
					onClick={ toggleCombineReferences }
					onKeyDown={ activateOnKey( toggleCombineReferences ) }
					role="button"
					tabIndex={ 0 }
					title={ t( 'Combine all references' ) }
					aria-label={ t( 'Combine all references' ) }
					aria-pressed={ showAll }
				>
					{ showAll ? <JoinFull /> : <JoinInner /> }
				</a>
			</div>
			<div ref={ textToCopy }>
				{ showAll || combinedData.hasOverlap ? (
					<SortGroupResults
						type={ type }
						initialGroup="verse"
						initialSort="desc"
						allowPreview={ true }
						minCountToShow={ showAll ? 1 : 2 }
						precomputedResults={ combinedData.results }
					/>
				) : (
					<p>{ t( 'No references are in more than one panel.' ) }</p>
				) }
			</div>
		</Collapsible>
	);
};

CombinedResults.propTypes = {
	type: PropTypes.string.isRequired,
};

export default React.memo( CombinedResults );
