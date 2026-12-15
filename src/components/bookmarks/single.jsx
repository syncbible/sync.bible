// External
import { useRef, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import activateOnKey from '../../lib/activate-on-key';
import { removeFromList, toggleListItemVisible } from '../../actions';
import Collapsible from '../collapsible';
import ReferenceText from '../reference-text';
import SearchLink from '../search-link';
import InlineResultsToggle from '../inline-results-toggle';
import WordStatsTable from '../word-stats-table';
import Shuffle from '../svg/shuffle';
import Stats from '../svg/stats';
import bible from '../../data/bible.js';
import { getMapAddress } from '../../lib/cross-reference-map-address';
import { calculateCommonWords } from '../../lib/reference';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import searchStyles from '../search/styles.module.scss';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

export default function Single( { bookmark, index } ) {
	const dispatch = useDispatch();
	const t = useTranslate();
	const data = useSelector( ( state ) => state.data );
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const bookmarkRef = useRef();
	const collapsibleRef = useRef();
	const userInterface = useSelector( ( state ) => state.userInterface );
	const [ activeTab, setActiveTab ] = useState( 'crossReferences' );
	const [ sort, setSort ] = useState( 'significanceDesc' );
	const columns = useSelector( ( state ) => state.reference );
	const isVisible = userInterface[ bookmark.id ];

	// Scroll into view when this bookmark becomes visible (newly added)
	useScrollIntoView( collapsibleRef, isVisible );
	const {
		data: { reference },
	} = bookmark;

	const common = useMemo(
		() => calculateCommonWords( reference, data ),
		[ reference, data ]
	);

	const handleToggle = () => {
		dispatch( toggleListItemVisible( bookmark ) );
	};

	const header = <ReferenceText reference={ reference } />;

	const renderCrossReferences = () => {
		if ( ! data.crossReferences ) {
			return t( 'Loading cross references' );
		}
		return (
			<div>
				{ bookmark.results.length > 0
					? t( 'Cross references:' )
					: t( 'No cross references' ) }
				<InlineResultsToggle />
				{ bookmark.results.length > 0 && (
					<div>
						<a
							className={ styles.mapLink }
							href={ getMapAddress(
								reference,
								columns.map( ( { version } ) => version )
							) }
							target="_blank"
							rel="noreferrer"
						>
							{ t( 'Cross reference map' ) }
						</a>
					</div>
				) }
				<div
					dir={
						bible.isRtlVersion( interfaceLanguage ) ? 'rtl' : 'ltr'
					}
				>
					<ol>
						{ bookmark.results.map(
							( crossReference, referenceKey ) => {
								const isActive =
									bookmark &&
									typeof bookmark.current !== 'undefined' &&
									bookmark.current === referenceKey;
								return (
									<SearchLink
										key={ referenceKey }
										index={ referenceKey }
										referenceString={
											crossReference.reference
										}
										wordId={ bookmark.id }
										isActive={ isActive }
									/>
								);
							}
						) }
					</ol>
				</div>
			</div>
		);
	};

	const renderStats = () => {
		if ( ! data.original ) {
			return <p>{ t( 'Loading original texts...' ) }</p>;
		}

		if ( ! common || Object.keys( common ).length === 0 ) {
			return <p>{ t( 'No words found in this verse.' ) }</p>;
		}

		return (
			<div className={ styles.statsWrapper }>
				<WordStatsTable
					common={ common }
					sort={ sort }
					setSort={ setSort }
				/>
			</div>
		);
	};

	const getActiveTab = () => {
		if ( activeTab === 'crossReferences' ) {
			return renderCrossReferences();
		}
		if ( activeTab === 'stats' ) {
			return renderStats();
		}
	};

	const renderTabs = () => {
		return (
			<>
				<div className={ searchStyles.tabs }>
					<a
						className={
							activeTab === 'crossReferences'
								? searchStyles.active
								: ''
						}
						onClick={ () => setActiveTab( 'crossReferences' ) }
						onKeyDown={ activateOnKey( () =>
							setActiveTab( 'crossReferences' )
						) }
						role="button"
						tabIndex={ 0 }
						aria-label={ t( 'Cross references:' ) }
						aria-pressed={ activeTab === 'crossReferences' }
					>
						<Shuffle />
					</a>
					<a
						className={
							activeTab === 'stats' ? searchStyles.active : ''
						}
						onClick={ () => setActiveTab( 'stats' ) }
						onKeyDown={ activateOnKey( () =>
							setActiveTab( 'stats' )
						) }
						role="button"
						tabIndex={ 0 }
						aria-label={ t( 'Stats' ) }
						aria-pressed={ activeTab === 'stats' }
					>
						<Stats />
					</a>
				</div>
				{ getActiveTab() }
			</>
		);
	};

	return (
		<Collapsible
			ref={ collapsibleRef }
			key={ index }
			header={ header }
			open={ userInterface[ bookmark.id ] }
			onToggle={ () => handleToggle() }
			textToCopy={ bookmarkRef }
			onRemove={ () => dispatch( removeFromList( bookmark ) ) }
			reference={ reference }
		>
			<div ref={ bookmarkRef }>{ renderTabs() }</div>
		</Collapsible>
	);
}

Single.propTypes = {
	bookmark: PropTypes.object.isRequired,
	index: PropTypes.number.isRequired,
};
