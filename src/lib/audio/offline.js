// Internal
import { GBT_ORIGIN, getOfflineBookByKey } from './sources';

/**
 * Offline listening.
 *
 * Whole books from our own CloudFront distribution can be downloaded into a
 * cache, which public/sw.js serves them from (including the byte ranges the
 * audio element asks for when seeking). They're kept until the listener
 * removes them (or the browser clears its storage).
 *
 * Chapters aren't saved automatically as they're played: the audio element
 * streams them in byte ranges, so saving a whole file means downloading it a
 * second time, doubling what each chapter costs us to serve.
 *
 * Only files we're licensed to let people keep copies of may be served from
 * GBT_ORIGIN, as this saves them on listeners' devices. See docs/audio.md.
 *
 * The cache name must match public/sw.js, which keeps this cache when the
 * app updates.
 */

export const DOWNLOADS_CACHE = 'sync.bible.audio.downloads';

const AUDIO_PATH = /\/audio\/v1\/(?:OT|NT)\/([^/]+)\/([^/]+)\/\d+\.mp3$/;

let state = {
	supported: false,
	// { [key]: { key, bytes, chapters, complete } } for downloaded books.
	downloads: {},
	// { [key]: { done, total } } while a book is downloading.
	progress: {},
	// From navigator.storage.estimate(), when the browser supports it.
	usage: null,
	quota: null,
	error: null,
};
const listeners = new Set();

function setState( changes ) {
	state = { ...state, ...changes };
	listeners.forEach( ( listener ) => listener() );
}

function isSupported() {
	return (
		typeof window !== 'undefined' &&
		'caches' in window &&
		'serviceWorker' in navigator
	);
}

/** Whether a URL is one of ours that can be saved for offline listening */
export function canSaveOffline( url ) {
	return !! url && url.startsWith( GBT_ORIGIN + '/' );
}

function getBookKey( url ) {
	const match = AUDIO_PATH.exec( new URL( url ).pathname );
	return match ? `${ match[ 1 ] }/${ match[ 2 ] }` : null;
}

// Cached responses carry their size, so totals don't need to read the audio.
function getSize( response ) {
	return parseInt( response?.headers.get( 'content-length' ), 10 ) || 0;
}

async function fetchForCache( url ) {
	const response = await fetch( url, { mode: 'cors' } );
	if ( ! response.ok ) {
		throw new Error( `Couldn't download ${ url } (${ response.status })` );
	}
	const blob = await response.blob();
	return new Response( blob, {
		headers: {
			'Content-Type':
				response.headers.get( 'content-type' ) || 'audio/mpeg',
			'Content-Length': String( blob.size ),
		},
	} );
}

async function getEntries( cacheName ) {
	const cache = await caches.open( cacheName );
	const requests = await cache.keys();
	return Promise.all(
		requests.map( async ( request ) => ( {
			url: request.url,
			bytes: getSize( await cache.match( request ) ),
		} ) )
	);
}

async function refreshStorageEstimate() {
	if ( ! navigator.storage?.estimate ) {
		return;
	}
	try {
		const { usage, quota } = await navigator.storage.estimate();
		setState( { usage, quota } );
	} catch {
		// Not available in this browser.
	}
}

/** Read what's saved, for the offline listening panel */
export async function refresh() {
	if ( ! isSupported() ) {
		return;
	}

	const downloaded = await getEntries( DOWNLOADS_CACHE );

	const downloads = {};
	downloaded.forEach( ( { url, bytes } ) => {
		const key = getBookKey( url );
		if ( ! key ) {
			return; // Verse timings and the recordings index.
		}
		downloads[ key ] = downloads[ key ] || {
			key,
			bytes: 0,
			chapters: 0,
			complete: false,
		};
		downloads[ key ].bytes += bytes;
		downloads[ key ].chapters++;
	} );

	await Promise.all(
		Object.values( downloads ).map( async ( download ) => {
			const book = await getOfflineBookByKey( download.key );
			download.complete =
				!! book && download.chapters >= book.urls.length;
		} )
	);

	setState( {
		supported: true,
		downloads,
	} );
	await refreshStorageEstimate();
}

let askedToPersist = false;

/**
 * Download a whole book for offline listening.
 *
 * @param {Object} book From getOfflineBook().
 */
export async function downloadBook( book ) {
	if ( ! isSupported() || state.progress[ book.key ] ) {
		return;
	}

	// Ask the browser not to clear downloads when space runs low. It may
	// decide for itself, or ask the listener.
	if ( ! askedToPersist && navigator.storage?.persist ) {
		askedToPersist = true;
		navigator.storage.persist().catch( () => {} );
	}

	const total = book.urls.length;
	const setProgress = ( done ) =>
		setState( {
			error: null,
			progress: { ...state.progress, [ book.key ]: { done, total } },
		} );
	setProgress( 0 );

	try {
		const downloads = await caches.open( DOWNLOADS_CACHE );

		// The book's verse timings, and the index of recordings that says the
		// book exists, so it still plays offline after the app updates.
		for ( const url of [ book.timingsUrl, book.indexUrl ] ) {
			await downloads.put( url, await fetchForCache( url ) );
		}

		let done = 0;
		for ( const url of book.urls ) {
			if ( ! ( await downloads.match( url ) ) ) {
				await downloads.put( url, await fetchForCache( url ) );
			}
			setProgress( ++done );
		}
	} catch ( error ) {
		console.warn( error );
		setState( {
			error: 'The download stopped. Check your connection and try again.',
		} );
	} finally {
		const progress = { ...state.progress };
		delete progress[ book.key ];
		setState( { progress } );
		await refresh();
	}
}

/**
 * Remove a downloaded book.
 *
 * @param {string} key The book's key, e.g. "HEB/Gen".
 */
export async function removeBook( key ) {
	if ( ! isSupported() ) {
		return;
	}

	const downloads = await caches.open( DOWNLOADS_CACHE );
	const [ recordingId, bookCode ] = key.split( '/' );
	const requests = await downloads.keys();
	await Promise.all(
		requests
			.filter(
				( { url } ) =>
					getBookKey( url ) === key ||
					url.endsWith( `/${ recordingId }/${ bookCode }.json` )
			)
			.map( ( request ) => downloads.delete( request ) )
	);
	await refresh();
}

export const offlineAudio = {
	subscribe( listener ) {
		listeners.add( listener );
		return () => listeners.delete( listener );
	},
	getState() {
		return state;
	},
};
