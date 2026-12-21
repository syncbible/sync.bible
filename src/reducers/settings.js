// Internal
import bible from '../data/bible.js';
import {
	areReferencesInSync,
	getReferenceFromHash,
	getVersionName,
	isWordReference,
} from '../lib/reference.js';

const ROUTER_ON_LOCATION_CHANGED = '@@router/ON_LOCATION_CHANGED';

// The versions in a URL like /KJV/Genesis/1/1/&/ESV/Genesis/1/1/.
const getVersionsFromPathname = ( pathname = '' ) =>
	pathname
		.split( '&' )
		.map( ( fragment ) => getVersionName( fragment.split( '/' )[ 1 ] ) )
		.filter( ( version ) => bible.Data.supportedVersions[ version ] );

// Harmony mode follows the URL, so going back from a harmony restores the
// mode the columns were in, and going forward into one turns it back on.
// A list of words doesn't change the mode, as words can be shown from either.
const getInSyncFromPathname = ( pathname, inSync ) => {
	const references = (
		pathname && pathname !== '/' ? getReferenceFromHash( pathname ) : []
	).filter( Boolean );
	if ( ! references.length || references.every( isWordReference ) ) {
		return inSync;
	}

	if ( references[ 0 ].book === 'Harmony' ) {
		return 'harmonised';
	}

	if ( inSync === 'harmonised' ) {
		return areReferencesInSync( references );
	}

	return inSync;
};

const initialState = {
	fontSize: '100%',
	fontFamily:
		'-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen-Sans", "Ubuntu", "Cantarell", "Helvetica Neue", Arial, Helvetica, sans-serif;',
	highlightWordsWith: 'same',
	referencePicker: 'select',
	inSync: true,
	expandedSearchResults: false,
	highlightSearchResults: false,
	interfaceLanguage: null,
	type: 'SETTINGS_CHANGE',
	darkMode: null,
	targetColumn: 0,
	sidebarWidth: null,
	// Combined panels list references in more than one panel ('overlap'), or
	// every reference in the group ('all').
	combineReferences: 'overlap',
	// Offer every version with Strong's numbers (marked * in the lists).
	versions: Object.keys( bible.Data.supportedVersions ).filter(
		( version ) => bible.Data.supportedVersions[ version ].strongs
	),
};

export default ( state = initialState, action ) => {
	switch ( action.type ) {
		case 'SETTINGS_CHANGE':
			return Object.assign( {}, state, action );

		case 'TOGGLE_VERSION':
			if ( state.versions.indexOf( action.version ) === -1 ) {
				return {
					...state,
					versions: [
						...new Set( [ ...state.versions, action.version ] ),
					],
				};
			} else {
				return {
					...state,
					versions: [
						...state.versions.filter(
							( version ) => version !== action.version
						),
					],
				};
			}

		case 'ADD_VERSION':
			return {
				...state,
				versions: [
					...new Set( [ ...state.versions, action.version ] ),
				],
			};

		// Select the versions in a link opened while the app is running, so
		// the version dropdowns can show them. On page load, the saved
		// settings can load after this, so root.jsx adds them again then.
		case ROUTER_ON_LOCATION_CHANGED: {
			const pathname = action.payload?.location?.pathname;
			const missingVersions = getVersionsFromPathname( pathname ).filter(
				( version ) => ! state.versions.includes( version )
			);
			const inSync = getInSyncFromPathname( pathname, state.inSync );
			if ( ! missingVersions.length && inSync === state.inSync ) {
				return state;
			}
			return {
				...state,
				inSync,
				versions: missingVersions.length
					? [
							...new Set( [
								...state.versions,
								...missingVersions,
							] ),
					  ]
					: state.versions,
			};
		}

		case 'TOGGLE_TRAY':
		case 'ADD_TRAY':
		case 'REMOVE_TRAY':
		case 'SET_TRAY_VISIBILITY_FILTER':
			return { ...state, sidebarWidth: null };

		default:
			return state;
	}
};
