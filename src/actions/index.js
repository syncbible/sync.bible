// External
import { push, pushStraight } from '@lagunovsky/redux-react-router';

// Internal
import {
	addColumnHelper,
	createReferenceLink,
	deleteColumnHelper,
	deleteColumnByIndexHelper,
	getAllLemmasFromReference,
	goToReferenceHelper,
	goToWordHelper,
	getSyncReference,
	getUnSyncReference,
	getNewVersionHash,
	swapColumnsHash,
	getHarmonisedVerses,
	findHarmonisedReference,
	sortReferences,
} from '../lib/reference.js';
import { isValidWord } from '../lib/word.js';
import bible from '../data/bible.js';

// Bibles and data files live in their own cache, which only changes when the
// files in public/bibles or public/data change. The build sets this to match
// the service worker (see scripts/vite-plugin-build-output.js).
const dataCacheKey = __DATA_CACHE_VERSION__; // eslint-disable-line no-undef

function saveToCache( url, response ) {
	if ( typeof caches === 'undefined' ) {
		return;
	}
	caches
		.open( dataCacheKey )
		.then( ( cache ) => cache.put( url, response ) )
		.catch( ( error ) => console.log( error.message ) );
}

export const goToReferenceAction = ( reference, targetColumn ) => {
	return function ( dispatch, getState ) {
		const state = getState();

		// Preserve the old version.
		const version = state.reference[ 0 ].version;
		reference.version = version;

		if ( typeof targetColumn === 'undefined' ) {
			targetColumn = state.settings.targetColumn;
		}

		// Harmonise reference if that setting is on.
		const inSync = state.settings.inSync;

		if ( inSync === 'harmonised' ) {
			reference = findHarmonisedReference( reference );
		}

		const newHash = goToReferenceHelper(
			state.reference,
			reference,
			targetColumn,
			state.settings.inSync
		);
		dispatch( push( newHash ) );
	};
};

export const goToWordAction = ( word, targetColumn, mode = 'replace' ) => {
	return function ( dispatch, getState ) {
		const state = getState();

		if ( typeof targetColumn === 'undefined' ) {
			targetColumn = state.settings.targetColumn;
		}

		const newHash = goToWordHelper(
			restoreFromSingle( state ),
			word,
			targetColumn,
			state.settings.inSync,
			mode
		);
		dispatch( push( newHash ) );
	};
};

export const goToChapterAction = ( chapterToGoTo ) => {
	return function ( dispatch, getState ) {
		const state = getState();
		const bookId = bible.getBookId( state.reference[ 0 ].book );
		const reference = { ...state.reference[ 0 ] };
		reference.verse = 1;
		if ( bible.Data.verses[ bookId - 1 ][ chapterToGoTo - 1 ] ) {
			reference.chapter = chapterToGoTo;
		} else {
			// Go to the last chapter.
			reference.chapter = bible.Data.verses[ bookId - 1 ].length;
		}
		dispatch( goToReferenceAction( reference ) );
	};
};

const restoreFromSingle = ( state ) => {
	if ( state.reference[ 0 ]?.version !== 'All' ) {
		return state.reference;
	}
	const ref = state.reference[ 0 ];
	const version = state.settings.interfaceLanguage || 'KJV';
	return [ { ...ref, version } ];
};

export const syncReferences = () => {
	return function ( dispatch, getState ) {
		const state = getState();
		const references = restoreFromSingle( state );
		const newHash = getSyncReference( references );
		dispatch( push( newHash ) );
		dispatch( settingsChange( 'inSync', true ) );
	};
};

export const unSyncReferences = () => {
	return function ( dispatch, getState ) {
		const state = getState();
		const references = restoreFromSingle( state );
		const newHash = getUnSyncReference( references );
		dispatch( push( newHash ) );
		dispatch( settingsChange( 'inSync', false ) );
	};
};

export const addColumnAction = ( version = '' ) => {
	return function ( dispatch, getState ) {
		const state = getState();
		const newHash = addColumnHelper( state.reference, version );
		dispatch( push( newHash ) );
	};
};

export const singleVerseAction = () => {
	return function ( dispatch, getState ) {
		const state = getState();
		const ref = state.reference[ 0 ];
		const newHash = createReferenceLink( { ...ref, version: 'All' } );
		dispatch( push( newHash ) );
	};
};

export const harmoniseAction = () => {
	return function ( dispatch, getState ) {
		const state = getState();
		const books = [ 'Matthew', 'Mark', 'Luke', 'John' ];
		const bookToHarmonise = books.indexOf( state.reference[ 0 ].book );
		let harmonisedReference = {
			book: 'Harmony',
			chapter: 1,
			verse: 1,
		};
		if ( bookToHarmonise > -1 ) {
			harmonisedReference = findHarmonisedReference(
				state.reference[ 0 ]
			);
		}

		const versions = state.reference.map( ( { version } ) => version );
		const referenceArray = books.map( ( book, index ) => {
			return {
				...harmonisedReference,
				version: versions[ index ] ?? versions[ 0 ],
			};
		} );

		dispatch( settingsChange( 'inSync', 'harmonised' ) );
		const newHash = getNewVersionHash( referenceArray );
		dispatch( push( newHash ) );
	};
};

export const deleteColumnAction = () => {
	return function ( dispatch, getState ) {
		const state = getState();
		const newHash = deleteColumnHelper( state.reference );
		dispatch( push( newHash ) );
	};
};

export const setTrayVisibilityFilter = ( filter ) => {
	return {
		type: 'SET_TRAY_VISIBILITY_FILTER',
		filter,
	};
};

export const toggleTray = ( trayId ) => {
	return {
		type: 'TOGGLE_TRAY',
		trayId,
	};
};

export const addTray = ( trayId ) => {
	return {
		type: 'ADD_TRAY',
		trayId,
	};
};

export const removeTray = ( trayId ) => {
	return {
		type: 'REMOVE_TRAY',
		trayId,
	};
};

export const setScrollChapter = ( book, chapter, index ) => {
	return {
		book,
		chapter,
		index,
		type: 'SET_SCROLL_CHAPTER',
	};
};

export const setScrollChapterHarmonised = ( chapter, verseNumber ) => {
	const harmonisedChapters = getHarmonisedVerses( { chapter, verseNumber } );
	const books = [ 'Matthew', 'Mark', 'Luke', 'John' ];
	return {
		type: 'SET_ALL_SCROLL_CHAPTERS',
		chapters: harmonisedChapters.map( ( reference, index ) => {
			return {
				book: books[ index ],
				chapter: reference[ 0 ],
			};
		} ),
	};
};

export function setScrollChapterSynced( book, chapter ) {
	return {
		book,
		chapter,
		type: 'SET_SCROLL_CHAPTER_SYNCED',
	};
}

export const settingsChange = ( settingName, settingValue ) => {
	const returnValue = {
		type: 'SETTINGS_CHANGE',
	};
	returnValue[ settingName ] = settingValue;

	return returnValue;
};

export const addVersion = ( version ) => {
	const returnValue = {
		type: 'ADD_VERSION',
	};
	returnValue[ 'version' ] = version;

	return returnValue;
};

export const toggleVersion = ( version ) => {
	const returnValue = {
		type: 'TOGGLE_VERSION',
	};
	returnValue[ 'version' ] = version;

	return returnValue;
};

export const showCrossReferences = ( reference ) => {
	return {
		reference,
		type: 'SHOW_CROSS_REFERENCES',
	};
};

export const findSimilarReferences = ( reference ) => {
	return function ( dispatch, getState ) {
		const searchParameters = {
			clusivity: 'inclusive',
			version: 'original',
			lemma: getAllLemmasFromReference(
				reference,
				getState().data.original
			),
			range: 'verse',
		};

		// Send data to our worker.
		postMessageToWorker( 'search', searchParameters, getState() );

		dispatch( {
			reference,
			type: 'FIND_SIMILAR_REFERENCES',
		} );
	};
};

// The data object the worker currently holds for each key. Copying a whole
// Bible into the worker is slow (hundreds of ms on the main thread), so the
// worker fetches each version itself and keeps it. We only send data across
// when it has been edited in this session (e.g. NMV_strongs word fixes).
const pristineData = new WeakSet(); // Data exactly as loaded from bibles/*.json.
const workerDataSent = {};
let latestState = null;

// If the worker can't load a Bible itself (e.g. offline with nothing cached),
// send it the copy we have and let it try again.
if ( typeof window !== 'undefined' && window.worker ) {
	window.worker.addEventListener( 'message', ( event ) => {
		if ( event.data.task !== 'needData' || ! latestState ) {
			return;
		}
		const { task, parameters, dataKey } = event.data.request;
		const data = latestState.data[ dataKey ];
		window.worker.postMessage( {
			task,
			parameters,
			dataKey,
			// An empty object gives no results rather than asking again.
			data: data && Object.keys( data ).length > 0 ? data : {},
		} );
		workerDataSent[ dataKey ] = data;
	} );
}

function postMessageToWorker( task, parameters, state, dataKeyOverride ) {
	const dataKey =
		dataKeyOverride ||
		( parameters.version === 'LC' ? 'original' : parameters.version );
	const data = state.data[ dataKey ];
	const message = { task, parameters, dataKey };
	latestState = state;

	const isEdited =
		data &&
		typeof data === 'object' &&
		Object.keys( data ).length > 0 && // Not the empty "loading" placeholder.
		! pristineData.has( data );
	if ( isEdited && workerDataSent[ dataKey ] !== data ) {
		// Edited in this session, so the file on the server is out of date.
		message.data = data;
		workerDataSent[ dataKey ] = data;
	}

	worker.postMessage( message );
}

// Every use of a Strong's number in a version's data, in Bible order.
export const getResultsForWord = ( versionData, strongsNumber ) => {
	const resultData = [];
	Object.keys( versionData ).forEach( ( book ) =>
		versionData[ book ].forEach( ( chapter, chapterNumber ) =>
			chapter.forEach( ( verse, verseNumber ) =>
				verse.forEach( ( word ) => {
					// Only split the word's numbers apart when it could match,
					// rather than making an array for every word in the Bible.
					if (
						! word[ 1 ] ||
						! word[ 1 ].includes( strongsNumber )
					) {
						return;
					}
					const lemmaArray = word[ 1 ].split( / |\// ); // should also split by &.
					if ( lemmaArray.indexOf( strongsNumber ) > -1 ) {
						resultData.push( {
							reference:
								book +
								'.' +
								( chapterNumber + 1 ) +
								'.' +
								( verseNumber + 1 ),
							word,
						} );
					}
				} )
			)
		)
	);
	return resultData.sort( sortReferences );
};

export const addWord = ( word ) => {
	return function ( dispatch ) {
		// Send data to our worker.
		dispatch( addToList( word ) );
	};
};

export const addSearchResults = ( word ) => {
	return function ( dispatch, getState ) {
		word.data.clusivity = 'exclusive';
		word.data.range = 'verse';
		// Finding every use means reading every word of the Bible, so the
		// worker does it, keeping the page responsive. It sends the results
		// back as ADD_SEARCH_RESULTS for these terms (see index.html).
		postMessageToWorker( 'word', word.data, getState(), word.data.version );
	};
};

export const removeWord = ( strongsNumber ) => {
	return {
		strongsNumber,
		type: 'REMOVE_WORD',
	};
};

export const clearAll = () => {
	return {
		type: 'CLEAR_ALL',
	};
};

export const toggleWord = ( strongsNumber ) => {
	return {
		strongsNumber,
		type: 'TOGGLE_WORD',
	};
};

export const openAdvancedSearch = () => {
	return {
		type: 'OPEN_ADVANCED_SEARCH',
	};
};

export const closeAdvancedSearch = () => {
	return {
		type: 'CLOSE_ADVANCED_SEARCH',
	};
};

export const addSearch = ( terms, target ) => {
	return function ( dispatch, getState ) {
		// Send data to our worker.
		postMessageToWorker( target, terms, getState() );

		const searchItem = {
			listType: 'search',
			data: terms,
			visible: true,
		};
		dispatch( addToList( searchItem ) );
	};
};

// Run a search for a list in the main panel, without adding it to the search
// tray. The results arrive as ADD_SEARCH_RESULTS for these terms.
export const runSearch = ( terms ) => {
	return function ( dispatch, getState ) {
		// The search form sets this too, but it may not have been opened.
		javascripture.reactHelpers.dispatch = dispatch;
		postMessageToWorker( 'search', terms, getState() );
	};
};

export const searchForWord = ( parameters ) => {
	return function ( dispatch, getState ) {
		dispatch( wordResultsLoading( parameters ) );

		// Send data to our worker.
		postMessageToWorker( 'word', parameters, getState() );
	};
};

export const wordResultsLoading = ( terms ) => {
	return {
		terms,
		type: 'WORD_RESULTS_LOADING',
	};
};

export const removeSearch = ( terms ) => {
	return {
		terms,
		type: 'REMOVE_SEARCH',
	};
};

export const toggleSearch = ( terms ) => {
	return {
		terms,
		type: 'TOGGLE_SEARCH',
	};
};

export const clearSearch = ( terms ) => {
	return {
		terms,
		type: 'CLEAR_SEARCH',
	};
};

export const setCurrentVerse = ( terms, index ) => {
	return {
		index,
		terms,
		type: 'SET_CURRENT_VERSE',
	};
};

export const goToNextCurrentVerse = () => {
	return {
		type: 'GO_TO_NEXT_CURRENT_VERSE',
	};
};

export const goToPreviousCurrentVerse = () => {
	return {
		type: 'GO_TO_PREVIOUS_CURRENT_VERSE',
	};
};

export const changeVersion = ( index, version ) => {
	return function ( dispatch, getState ) {
		const state = getState();
		const newHash = getNewVersionHash(
			state.reference,
			parseInt( index ),
			version
		);
		const { scrollChapter } = state;
		// Straight away, so that the name below is set after it.
		dispatch( pushStraight( newHash ) );
		// The address has the chapter that was opened, which may not be the one
		// that has been scrolled to since. Changing version stays there, so
		// keep showing its name.
		dispatch( {
			type: 'SET_ALL_SCROLL_CHAPTERS',
			chapters: scrollChapter,
		} );
	};
};

export const swapColumns = ( indexA, indexB ) => {
	return function ( dispatch, getState ) {
		const state = getState();
		const newHash = swapColumnsHash( state.reference, indexA, indexB );
		dispatch( push( newHash ) );
	};
};

export const removeColumn = ( index ) => {
	return function ( dispatch, getState ) {
		const state = getState();
		// Don't allow removing the last column
		if ( state.reference.length <= 1 ) {
			return;
		}
		const newHash = deleteColumnByIndexHelper( state.reference, index );
		dispatch( push( newHash ) );
	};
};

export const setReference = ( reference, index ) => {
	return {
		reference,
		index,
		type: 'SET_REFERENCE',
	};
};

export const referenceSelectorMobileSetBook = (
	bookName,
	bookIndex,
	index
) => {
	return {
		bookName,
		bookIndex,
		index,
		type: 'REFERENCE_SELECTOR_MOBILE_SET_BOOK',
	};
};

export const closeReferenceSelectorMobile = ( index ) => {
	return {
		index,
		type: 'CLOSE_REFERENCE_SELECTOR_MOBILE',
	};
};

export const toggleReferenceSelectorMobile = ( index ) => {
	return {
		index,
		type: 'TOGGLE_REFERENCE_SELECTOR_MOBILE',
	};
};

export const openReferenceSelectorMobile = ( index ) => {
	return {
		index,
		type: 'OPEN_REFERENCE_SELECTOR_MOBILE',
	};
};

export const activateSearchSelect = ( target ) => {
	return {
		target,
		type: 'ACTIVATE_SEARCH_SELECT',
	};
};

export const deactivateSearchSelect = () => {
	return {
		type: 'DEACTIVATE_SEARCH_SELECT',
	};
};

export const updateSearchForm = ( name, value ) => {
	return {
		name,
		value,
		type: 'UPDATE_SEARCH_FORM',
	};
};

export const appendToSearchForm = ( name, value ) => {
	return {
		name,
		value,
		type: 'APPEND_TO_SEARCH_FORM',
	};
};

export const clearSearchForm = () => {
	return {
		type: 'CLEAR_SEARCH_FORM',
	};
};

function requestData( key ) {
	return {
		type: 'REQUEST_DATA',
		key,
	};
}

export function receiveData( key, data ) {
	return {
		type: 'RECEIVE_DATA',
		key,
		data,
	};
}

export const fetchData = ( key ) => {
	return async function ( dispatch, getState ) {
		const { data } = getState(); // check that the data isn't already in state
		if ( data[ key ] ) {
			return;
		}

		dispatch( requestData( key ) );

		try {
			const url = `bibles/${ key }.json`;
			const response = await fetch( url );
			if ( ! response.ok ) {
				throw new Error( `Response status: ${ response.status }` );
			}

			// Save the response we already have, rather than downloading it again.
			saveToCache( url, response.clone() );

			const json = await response.json();
			const books = json.books ? json.books : json;
			pristineData.add( books );
			dispatch( receiveData( key, books ) );
		} catch ( error ) {
			console.log( error.message );
		}

		// If we load NMV_strongs, we need to load the translation data as well.
		if ( key === 'NMV_strongs' ) {
			try {
				const url = 'data/farsi-translations.json';
				const response = await fetch( url );
				if ( ! response.ok ) {
					throw new Error( `Response status: ${ response.status }` );
				}

				saveToCache( url, response.clone() );
				const json = await response.json();
				dispatch( receiveData( 'farsiTranslations', json ) );
			} catch ( error ) {
				console.log( error.message );
			}
		}
	};
};

// Data files being downloaded, so asking twice doesn't download twice.
const dataFilesLoading = {};

export function fetchDataAsync( key ) {
	return function ( dispatch, getState ) {
		const { data } = getState();
		if ( data[ key ] ) {
			return Promise.resolve();
		}
		if ( ! dataFilesLoading[ key ] ) {
			dataFilesLoading[ key ] = loadDataFile( key, dispatch ).finally(
				() => {
					delete dataFilesLoading[ key ];
				}
			);
		}
		return dataFilesLoading[ key ];
	};
}

async function loadDataFile( key, dispatch ) {
	try {
		const url = `data/${ key }.json`;
		const response = await fetch( url, {
			mode: 'same-origin',
			credentials: 'same-origin',
		} );
		if ( ! response.ok ) {
			throw new Error( `Response status: ${ response.status }` );
		}

		// Add to the cache - most things are already, except comparisonData.
		saveToCache( url, response.clone() );
		const json = await response.json();
		dispatch( receiveData( key, json ) );
	} catch ( error ) {
		console.error( `Failed to fetch ${ key }:`, error.message );
		console.error( 'Full error:', error );
	}
}

export const setReferenceInfo = ( reference ) => {
	return {
		type: 'SET_REFERENCE_INFO',
		reference: reference,
	};
};

export const setReferenceInfoCompareWith = ( referenceToCompareWith ) => {
	return {
		type: 'SET_REFERENCE_INFO_COMPARE_WITH',
		referenceToCompareWith: referenceToCompareWith,
	};
};

export const setReferenceInfoLimit = ( limit ) => {
	return {
		type: 'SET_REFERENCE_INFO_LIMIT',
		limit,
	};
};

export const selectWord = ( props ) => {
	const { word, lemma, morph, version } = props;

	return function ( dispatch, getState ) {
		const searchSelect = getState().searchSelect;
		const data = getState().data;
		if ( searchSelect ) {
			// If there's a book then this is a reference.
			if ( searchSelect.book ) {
				// Get the reference.
				const { book, chapter, verse, index } = searchSelect;

				// Get the current word
				const currentWord =
					data[ 'NMV_strongs' ][ book ][ chapter ][ verse ][ index ];

				// Create a new verse array with the updated word
				const updatedVerse = [
					...data[ 'NMV_strongs' ][ book ][ chapter ][ verse ],
				];
				updatedVerse[ index ] = [ currentWord[ 0 ], lemma ];

				// Create new nested objects to ensure reference changes
				const updatedNMVStrongs = {
					...data[ 'NMV_strongs' ],
					[ book ]: {
						...data[ 'NMV_strongs' ][ book ],
						[ chapter ]: [
							...data[ 'NMV_strongs' ][ book ][ chapter ],
						],
					},
				};
				updatedNMVStrongs[ book ][ chapter ][ verse ] = updatedVerse;

				// Push the update to the store with new reference
				dispatch( receiveData( 'NMV_strongs', updatedNMVStrongs ) );
			} else {
				dispatch(
					appendToSearchForm( searchSelect, props[ searchSelect ] )
				);
				dispatch( updateSearchForm( 'version', version ) );
			}
			dispatch( deactivateSearchSelect() );
		} else {
			dispatch( addTray( 'word' ) );

			lemma &&
				lemma.split( /[&\s]/ ).map( ( strongsNumber ) => {
					if ( ! isValidWord( strongsNumber ) ) {
						return;
					}

					dispatch(
						addWord( {
							listType: 'word',
							data: {
								lemma: strongsNumber,
								morphology: morph,
								version: version,
								clickedWord: word,
							},
							visible: true,
						} )
					);
				} );
		}
	};
};

export const addToList = ( item ) => {
	return ( dispatch, getState ) => {
		const state = getState();
		// Get all items of the same type from the list
		const itemsOfSameType = state.list.filter(
			( listItem ) => listItem.listType === item.listType
		);
		// Get their IDs
		const itemIdsToClose = itemsOfSameType.map(
			( listItem ) => listItem.id
		);

		dispatch( {
			type: 'ADD_TO_LIST',
			item: item,
			itemIdsToClose: itemIdsToClose,
		} );
	};
};

export const removeFromList = ( item ) => {
	return function ( dispatch ) {
		dispatch( removeSearch( item ) );
		dispatch( {
			type: 'REMOVE_FROM_LIST',
			item: item,
		} );
	};
};

export const removeTypeFromList = ( listType ) => {
	return {
		type: 'REMOVE_TYPE_FROM_LIST',
		listType: listType,
	};
};

export const toggleListItemVisible = ( item ) => {
	return {
		type: 'TOGGLE_LIST_ITEM_VISIBLE',
		item: item,
	};
};

export const closeAllListItems = ( trayId ) => {
	return ( dispatch, getState ) => {
		const list = getState().list;
		// Get all list items of this type
		const itemsOfType = list.filter( ( item ) => item.listType === trayId );
		// Get their IDs
		const itemIds = itemsOfType.map( ( item ) => item.id );

		dispatch( {
			type: 'CLOSE_ALL_LIST_ITEMS',
			itemIds,
		} );
	};
};

export const setCurrentListResult = ( id, index ) => {
	return {
		id,
		index,
		type: 'SET_CURRENT_LIST_RESULT',
	};
};

export const updateData = ( { version, word, lemma, morph, translation } ) => {
	return {
		type: 'UPDATE_DATA',
		version,
		word,
		lemma,
		morph,
		translation,
	};
};
