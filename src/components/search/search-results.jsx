// External
import React, { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import Collapsible from '../collapsible';
import SearchBlock from './search-block';
import SearchStats from './search-stats';
import Search from '../svg/search';
import Stats from '../svg/stats';
import activateOnKey from '../../lib/activate-on-key';
import styles from './styles.module.scss';
import {
	goToWordAction,
	removeFromList,
	toggleListItemVisible,
} from '../../actions';
import { getWordListMode } from '../../lib/reference';
import { createSearchItem, getSearchLabel } from '../../lib/search-list';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import { useTranslate } from '../../lib/i18n';

const wordListTitles = {
	replace: 'Show all results in the main panel',
	add: 'Add to the word list in the main panel',
	remove: 'Remove from the word list in the main panel',
};

// Single search result item component
const SearchResultItem = ( {
	searchTerm,
	index,
	activeTabs,
	setActiveTabs,
} ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const userInterface = useSelector( ( state ) => state.userInterface );
	const collapsibleRef = useRef( null );
	const isVisible = userInterface[ searchTerm.id ];

	// Scroll into view when this search becomes visible (newly added)
	useScrollIntoView( collapsibleRef, isVisible );

	const termTitle = ( {
		clusivity,
		version,
		lemma,
		morph,
		range,
		strict,
		word,
	} ) => {
		return (
			t( 'word' ) +
			': ' +
			word +
			'\n' +
			t( 'strongs number' ) +
			': ' +
			lemma +
			'\n' +
			t( 'morphology' ) +
			': ' +
			morph +
			'\n' +
			t( 'version' ) +
			': ' +
			version +
			'\n' +
			t( 'clusivity' ) +
			': ' +
			clusivity +
			'\n' +
			t( 'range' ) +
			': ' +
			range +
			'\n' +
			t( 'strict' ) +
			': ' +
			strict
		);
	};

	const header = getSearchLabel( searchTerm.data );

	// What the book icon does, given what the main panel shows.
	const searchItem = createSearchItem( searchTerm.data );
	const wordListMode = useSelector( ( state ) =>
		getWordListMode(
			state.settings.inSync
				? state.reference[ 0 ]
				: state.reference[ state.settings.targetColumn ],
			searchItem
		)
	);

	const activeTab = activeTabs[ searchTerm.id ] || 'search';
	const setActiveTab = ( tab ) => {
		setActiveTabs( ( prev ) => ( {
			...prev,
			[ searchTerm.id ]: tab,
		} ) );
	};

	const getActiveTab = () => {
		if ( activeTab === 'search' ) {
			return <SearchBlock { ...searchTerm } />;
		}

		if ( activeTab === 'stats' ) {
			return <SearchStats { ...searchTerm } />;
		}
	};

	return (
		<Collapsible
			ref={ collapsibleRef }
			title={ termTitle( searchTerm.data ) }
			key={ index }
			header={ header }
			open={ userInterface[ searchTerm.id ] }
			onToggle={ () => dispatch( toggleListItemVisible( searchTerm ) ) }
			onRemove={ () => dispatch( removeFromList( searchTerm ) ) }
			onShowWordList={ () =>
				dispatch(
					goToWordAction( searchItem, undefined, wordListMode )
				)
			}
			showWordListTitle={ t( wordListTitles[ wordListMode ] ) }
			wordListMode={ wordListMode }
		>
			<div className={ styles.tabs }>
				<a
					className={ activeTab === 'search' ? styles.active : '' }
					onClick={ () => setActiveTab( 'search' ) }
					onKeyDown={ activateOnKey( () =>
						setActiveTab( 'search' )
					) }
					role="button"
					tabIndex={ 0 }
					aria-label={ t( 'Search' ) }
					aria-pressed={ activeTab === 'search' }
				>
					<Search />
				</a>
				<a
					className={ activeTab === 'stats' ? styles.active : '' }
					onClick={ () => setActiveTab( 'stats' ) }
					onKeyDown={ activateOnKey( () => setActiveTab( 'stats' ) ) }
					role="button"
					tabIndex={ 0 }
					aria-label={ t( 'Stats' ) }
					aria-pressed={ activeTab === 'stats' }
				>
					<Stats />
				</a>
			</div>

			{ getActiveTab() }
		</Collapsible>
	);
};

SearchResultItem.propTypes = {
	searchTerm: PropTypes.object.isRequired,
	index: PropTypes.number.isRequired,
	activeTabs: PropTypes.object.isRequired,
	setActiveTabs: PropTypes.func.isRequired,
};

const SearchResults = () => {
	const [ activeTabs, setActiveTabs ] = useState( {} );
	const list = useSelector( ( state ) => state.list );
	const searchTerms = list.filter(
		( { listType } ) => listType === 'search'
	);

	return searchTerms.map( ( searchTerm, index ) => (
		<SearchResultItem
			key={ searchTerm.id }
			searchTerm={ searchTerm }
			index={ index }
			activeTabs={ activeTabs }
			setActiveTabs={ setActiveTabs }
		/>
	) );
};

export default React.memo( SearchResults );
