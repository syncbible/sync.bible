// Internal
import bible from '../data/bible.js';

const ROUTER_ON_LOCATION_CHANGED = '@@router/ON_LOCATION_CHANGED';

// The versions in a URL like /KJV/Genesis/1/1/&/ESV/Genesis/1/1/.
const getVersionsFromPathname = ( pathname = '' ) =>
	pathname
		.split( '&' )
		.map( ( fragment ) => fragment.split( '/' )[ 1 ] )
		.filter( ( version ) => bible.Data.supportedVersions[ version ] );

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
			const missingVersions = getVersionsFromPathname(
				action.payload?.location?.pathname
			).filter( ( version ) => ! state.versions.includes( version ) );
			if ( ! missingVersions.length ) {
				return state;
			}
			return {
				...state,
				versions: [ ...new Set( [ ...state.versions, ...missingVersions ] ) ],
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
