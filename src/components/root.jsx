// External
import { useEffect, useMemo, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { replace } from '@lagunovsky/redux-react-router';

// Internal
import Dock from './dock';
import ReferenceWrapper from '../components/reference-wrapper';
import KeyboardShortcuts from './keyboard-shortcuts';
import Trays from './trays';
import WordHighlight from './word-highlight';
import InitialView from './inital-view';
import AudioPlayer from './audio-player';
import styles from './root.module.scss';
import { addVersion, fetchDataAsync, settingsChange } from '../actions';
import { rootClasses } from './utils';
import { selectAllSettings, selectReferenceData } from '../selectors';
import { getAddressToRestore, getReferenceFromHash } from '../lib/reference';
import bible from '../data/bible';
import { useLocale } from '../lib/i18n';

export default function Root() {
	const dispatch = useDispatch();
	const locale = useLocale();

	// Keep the document language in step with the interface language.
	useEffect( () => {
		document.documentElement.lang = locale;
	}, [ locale ] );
	const hasInitialized = useRef( false );

	// On initial mount, process URL to set reference and interface language
	// URL takes precedence over persisted state
	useEffect( () => {
		if ( ! hasInitialized.current ) {
			hasInitialized.current = true;

			if ( window.location.hash ) {
				const hash = window.location.hash.replace( '#', '' );
				if ( hash && hash !== '/' ) {
					// Parse the hash to extract reference data
					const parsedReferences = getReferenceFromHash( hash );
					if (
						parsedReferences &&
						parsedReferences.length > 0 &&
						parsedReferences[ 0 ]
					) {
						const firstReference = parsedReferences[ 0 ];
						const version = firstReference.version;

						// Set interface language from the first version in the URL
						if (
							version &&
							bible.Data.supportedVersions[ version ]
						) {
							dispatch(
								settingsChange( 'interfaceLanguage', version )
							);
						}
					}

					// Select the versions in the URL, so a shared link to a
					// version that isn't selected yet still shows it. This
					// runs after the saved settings load, so they don't
					// overwrite it.
					( parsedReferences || [] ).forEach( ( reference ) => {
						if (
							reference?.version &&
							bible.Data.supportedVersions[ reference.version ]
						) {
							dispatch( addVersion( reference.version ) );
						}
					} );

					// Navigate to URL to ensure it takes precedence over persisted state
					const expectedPath = hash.startsWith( '/' )
						? hash
						: '/' + hash;
					dispatch( replace( expectedPath ) );
				}
			}
		}
	}, [ dispatch ] );

	// Fetch the other data we need - we precache this as a lot of features depend on it
	// and we want them to work in offline mode.
	// Don't store it in the global state as that is cached in local storage
	// and we don't want to fill up local storage with immutable data.
	//
	// The word families are needed to colour the words, so load them now. The
	// cross references, dictionary and lemmas (about 10 MB) aren't needed until
	// something is clicked, so load them once the page is idle. Anything that
	// reads them re-renders when they arrive.
	useEffect( () => {
		dispatch( fetchDataAsync( 'strongsObjectWithFamilies' ) );

		const loadTheRest = () => {
			dispatch( fetchDataAsync( 'crossReferences' ) );
			dispatch( fetchDataAsync( 'strongsDictionary' ) );
			dispatch( fetchDataAsync( 'lemmas' ) ); // So that stats and comparison tabs work offline.
		};
		if ( typeof window.requestIdleCallback === 'function' ) {
			const id = window.requestIdleCallback( loadTheRest, {
				timeout: 10000,
			} );
			return () => window.cancelIdleCallback( id );
		}
		const timeout = setTimeout( loadTheRest, 3000 );
		return () => clearTimeout( timeout );
	}, [ dispatch ] ); // Use the useEffect so this runs after the component mounts.

	const reference = useSelector( selectReferenceData );
	const pathname = useSelector(
		( state ) => state.router.location?.pathname
	);

	// The saved passage is shown when the address has no verse, so put it in the
	// address too. The heading and the page title are set from there.
	useEffect( () => {
		const address = getAddressToRestore( window.location.hash, reference );
		if ( address ) {
			dispatch( replace( address ) );
		}
	}, [ dispatch, pathname, reference ] );

	const settings = useSelector( selectAllSettings );
	const { darkMode, expandedSearchResults, fontFamily, fontSize } = settings;

	// Memoize body styles to avoid recalculation
	const bodyStyles = useMemo( () => {
		return `body, .root { font-family: ${ fontFamily }; font-size: ${ fontSize }; }`;
	}, [ fontFamily, fontSize ] );

	useEffect( () => {
		// show the fallback errors which are hidden initially.
		// this does mean that if this component has an error then nothing will load.
		window.errors.style.display = 'block';
	}, [] );

	// Memoize classes to avoid recalculation
	const classes = useMemo(
		() => rootClasses( darkMode, expandedSearchResults ),
		[ darkMode, expandedSearchResults ]
	);

	// Memoize reference component
	const referenceComponent = useMemo(
		() => (
			<>
				<Dock />
				<ReferenceWrapper />
			</>
		),
		[]
	);

	return (
		<div className={ classes }>
			<div className={ styles.root }>
				{ reference.length > 0 && <Trays /> }

				<style>{ bodyStyles }</style>
				<KeyboardShortcuts />
				<WordHighlight />
				{ referenceComponent }
				<InitialView />
				<AudioPlayer />
			</div>
		</div>
	);
}
