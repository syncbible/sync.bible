// Cache versions - filled in by the build in dist/sw.js
// (scripts/vite-plugin-build-output.js). Don't edit them here.
// CACHE_VERSION changes with every build and holds the app itself.
// DATA_CACHE_VERSION only changes when files in public/bibles or public/data
// change, so downloaded Bibles survive deploys of new app code.
const CACHE_VERSION = 'sync.bible.dev';
const DATA_CACHE_VERSION = 'sync.bible.data.dev';
const CACHE_NAME = CACHE_VERSION;

// Books downloaded for offline listening (see src/lib/audio/offline.js, which
// uses the same name). It isn't versioned, so app updates keep it.
const AUDIO_CACHE = 'sync.bible.audio.downloads';
// Our CloudFront distribution. Only files we may let people keep copies of
// are served from it (see docs/audio.md).
const AUDIO_ORIGIN = 'https://d27klxkmkurpui.cloudfront.net';
const DATA_CACHE_NAME = DATA_CACHE_VERSION;

// App files to cache
const FILES_TO_CACHE = [
	'/',
	'/index.html',
	'/manifest.json',
	'/syncbible.svg',
	'/api/searchApi.js',
	'/workers/worker.js',
	// The built scripts and styles in /assets, including the parts loaded on
	// demand (translations, cross references...). Their names depend on the
	// build, so scripts/vite-plugin-build-output.js fills this in.
	...[],
];

// Data files to cache
const DATA_FILES_TO_CACHE = [
	'/data/strongsObjectWithFamilies.json',
	'/data/strongsDictionary.json',
	'/data/crossReferences.json',
	'/data/lemmas.json',
];

function isDataRequest( url ) {
	const { origin, pathname } = new URL( url );
	return (
		origin === self.location.origin &&
		( pathname.startsWith( '/bibles/' ) || pathname.startsWith( '/data/' ) )
	);
}

// Fetch from the server, not the browser's HTTP cache. GitHub Pages lets
// browsers keep files for 10 minutes, so a new version could otherwise cache
// the previous index.html, which points at built files the deploy removed.
const fresh = ( files ) =>
	files.map( ( file ) => new Request( file, { cache: 'reload' } ) );

// Install - cache files
self.addEventListener( 'install', ( event ) => {
	event.waitUntil(
		Promise.all( [
			caches
				.open( CACHE_NAME )
				.then( ( cache ) => cache.addAll( fresh( FILES_TO_CACHE ) ) ),
			caches.open( DATA_CACHE_NAME ).then( async ( cache ) => {
				// Only download data files we don't already have.
				const missing = [];
				for ( const file of DATA_FILES_TO_CACHE ) {
					if ( ! ( await cache.match( file ) ) ) {
						missing.push( file );
					}
				}
				return cache.addAll( fresh( missing ) );
			} ),
		] )
	);
	// Force the waiting service worker to become the active service worker
	self.skipWaiting();
} );

// Activate - clean up old caches, keeping the current app and data caches
self.addEventListener( 'activate', ( event ) => {
	event.waitUntil(
		caches.keys().then( ( cacheNames ) => {
			return Promise.all(
				cacheNames.map( ( cacheName ) => {
					if (
						cacheName !== CACHE_NAME &&
						cacheName !== DATA_CACHE_NAME &&
						cacheName !== AUDIO_CACHE
					) {
						return caches.delete( cacheName );
					}
				} )
			);
		} )
	);
	// Take control of all pages immediately
	self.clients.claim();
} );

// Fetch - serve from cache, fallback to network
self.addEventListener( 'fetch', ( event ) => {
	if ( event.request.method !== 'GET' ) {
		return;
	}

	// Play audio saved for offline listening, or fetch it as normal.
	if ( event.request.url.startsWith( AUDIO_ORIGIN + '/audio/' ) ) {
		event.respondWith( serveAudio( event.request ) );
		return;
	}

	// Verse timings: the network first, so new recordings and corrected timings
	// show up, then any saved copy when offline.
	if (
		event.request.url.startsWith( self.location.origin ) &&
		new URL( event.request.url ).pathname.startsWith( '/audio-timings/' )
	) {
		event.respondWith( serveTimings( event.request ) );
		return;
	}

	// Let the browser handle audio (range requests) and other sites' APIs directly.
	if (
		event.request.destination === 'audio' ||
		! event.request.url.startsWith( self.location.origin )
	) {
		return;
	}

	// The dev server's cache keeps the same name, so it would go on serving old
	// copies of the files in public/ after they're edited. Only use it offline.
	if (
		CACHE_VERSION === 'sync.bible.dev' &&
		! isDataRequest( event.request.url )
	) {
		event.respondWith(
			fetch( event.request ).catch( async () => {
				const saved = await caches.match( event.request );
				return saved || offlineResponse();
			} )
		);
		return;
	}

	const targetCache = isDataRequest( event.request.url )
		? DATA_CACHE_NAME
		: CACHE_NAME;

	event.respondWith(
		caches.match( event.request ).then( ( response ) => {
			// If we have a cached response, return it
			if ( response ) {
				return response;
			}

			// Otherwise, fetch from network and cache it
			return fetch( event.request )
				.then( ( networkResponse ) => {
					// Only cache successful responses
					if (
						! networkResponse ||
						networkResponse.status !== 200 ||
						networkResponse.type === 'error'
					) {
						return networkResponse;
					}

					// Cache responses for same-origin requests
					if (
						event.request.url.startsWith( self.location.origin )
					) {
						const responseToCache = networkResponse.clone();
						caches.open( targetCache ).then( ( cache ) => {
							cache.put( event.request, responseToCache );
						} );
					}

					return networkResponse;
				} )
				.catch( () => {
					// If network fails and we don't have a cache, return offline page
					// For now, just fail gracefully
					return new Response( 'Offline', {
						status: 503,
						statusText: 'Service Unavailable',
					} );
				} );
		} )
	);
} );

async function findSavedAudio( url ) {
	const cache = await caches.open( AUDIO_CACHE );
	return ( await cache.match( url ) ) || null;
}

// How long to wait for the network before using a saved copy of the verse
// timings, so a poor connection doesn't hold up a downloaded book.
const TIMINGS_TIMEOUT = 3000;

// Fetch verse timings, keeping a copy for this version of the app and
// refreshing any copy saved with a downloaded book. Offline, or if the network
// is slow and there's a saved copy, answer from the saved copy.
async function serveTimings( request ) {
	const network = fetchAndSaveTimings( request );
	const saved = await caches.match( request );
	if ( ! saved ) {
		return network.catch( () => offlineResponse() );
	}

	const timeout = new Promise( ( resolve ) =>
		setTimeout( () => resolve( null ), TIMINGS_TIMEOUT )
	);
	const response = await Promise.race( [
		network.catch( () => null ),
		timeout,
	] );
	return response || saved;
}

// Keeps a copy for this version of the app, and refreshes any copy saved with
// a downloaded book. It carries on in the background after a timeout, so the
// saved copy is up to date next time.
async function fetchAndSaveTimings( request ) {
	const response = await fetch( request );
	if ( response.ok ) {
		const appCache = await caches.open( CACHE_NAME );
		await appCache.put( request, response.clone() );
		const audioCache = await caches.open( AUDIO_CACHE );
		if ( await audioCache.match( request ) ) {
			await audioCache.put( request, response.clone() );
		}
	}
	return response;
}

function offlineResponse() {
	return new Response( 'Offline', {
		status: 503,
		statusText: 'Service Unavailable',
	} );
}

// Answer from a saved file, including the byte ranges the audio element asks
// for when it starts or seeks, so playback works offline.
async function serveAudio( request ) {
	const saved = await findSavedAudio( request.url );
	if ( ! saved ) {
		return fetch( request );
	}

	const blob = await saved.blob();
	const size = blob.size;
	const type = saved.headers.get( 'content-type' ) || 'audio/mpeg';
	const match = /^bytes=(\d*)-(\d*)$/.exec( request.headers.get( 'range' ) || '' );

	if ( ! match ) {
		return new Response( blob, {
			status: 200,
			headers: {
				'Content-Type': type,
				'Content-Length': String( size ),
				'Accept-Ranges': 'bytes',
			},
		} );
	}

	let start, end;
	if ( match[ 1 ] === '' ) {
		// The last N bytes.
		start = Math.max( size - parseInt( match[ 2 ], 10 ), 0 );
		end = size - 1;
	} else {
		start = parseInt( match[ 1 ], 10 );
		end = match[ 2 ] ? Math.min( parseInt( match[ 2 ], 10 ), size - 1 ) : size - 1;
	}

	if ( start >= size || start > end ) {
		return new Response( null, {
			status: 416,
			headers: { 'Content-Range': `bytes */${ size }` },
		} );
	}

	return new Response( blob.slice( start, end + 1 ), {
		status: 206,
		headers: {
			'Content-Type': type,
			'Content-Length': String( end - start + 1 ),
			'Content-Range': `bytes ${ start }-${ end }/${ size }`,
			'Accept-Ranges': 'bytes',
		},
	} );
}
