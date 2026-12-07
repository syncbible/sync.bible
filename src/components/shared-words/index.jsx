// External
import { useState, useMemo, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { fetchData } from '../../actions/index.js';
import Collapsible from '../collapsible/index.jsx';
import {
	getSharedWordsFromReferences,
	getListOfReferencesFromType,
} from './utils.js';
import WordStatsTable from '../word-stats-table';
import LimitControl from '../limit-control';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

function SharedWords( { type } ) {
	const [ limit, setLimit ] = useState( 100 );
	const [ sortBy, setSortBy ] = useState( 'significanceDesc' );
	const [ open, setOpen ] = useState( false );
	const collapsibleRef = useRef( null );
	const list = useSelector( ( state ) => state.list );
	const listOfReferences = useMemo(
		() => getListOfReferencesFromType( list, type ),
		[ list, type ]
	);
	const dispatch = useDispatch();
	const t = useTranslate();
	// Only the data this uses, so loading other data doesn't re-render it.
	const original = useSelector( ( state ) => state.data.original );
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	// Scroll into view when this panel is opened
	useScrollIntoView( collapsibleRef, open );

	useEffect( () => {
		if ( listOfReferences.length > 0 ) {
			// Get the data for bookmark lemmas.
			dispatch( fetchData( 'original' ) );
		}
	}, [ listOfReferences.length, dispatch ] );

	// Reading every word of every result is slow, and only shown when the
	// section is open, so only work it out then (and only when it changes).
	const sharedWords = useMemo(
		() =>
			open
				? getSharedWordsFromReferences(
						listOfReferences,
						{ original, strongsObjectWithFamilies },
						limit
				  )
				: {},
		[ open, listOfReferences, original, strongsObjectWithFamilies, limit ]
	);

	// Filter to only show words that appear in more than one reference
	// but display the total occurrences count
	const filteredSharedWords = useMemo( () => {
		const filtered = {};
		Object.keys( sharedWords ).forEach( ( word ) => {
			if ( sharedWords[ word ].referenceCount > 1 ) {
				filtered[ word ] = sharedWords[ word ].totalOccurrences;
			}
		} );
		return filtered;
	}, [ sharedWords ] );

	// Convert SharedWords sort format to WordStatsTable format
	const convertedSort = sortBy === 'count-desc' ? 'usesDesc' : sortBy;

	return listOfReferences.length > 1 ? (
		<Collapsible
			ref={ collapsibleRef }
			open={ open }
			onToggle={ () => {
				setOpen( ! open );
			} }
			header={ t( 'Shared words' ) }
		>
			<div>{ t( 'Words that are used in more than one reference' ) }</div>
			<LimitControl limit={ limit } onChange={ setLimit } />
			{ Object.keys( filteredSharedWords ).length > 0 ? (
				<div className={ styles.tableWrapper }>
					<WordStatsTable
						common={ filteredSharedWords }
						sort={ convertedSort }
						setSort={ setSortBy }
					/>
				</div>
			) : (
				<p>{ t( 'No shared words found.' ) }</p>
			) }
		</Collapsible>
	) : null;
}

SharedWords.propTypes = {
	type: PropTypes.string.isRequired,
};

export default SharedWords;
