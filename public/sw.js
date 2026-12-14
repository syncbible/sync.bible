// Cache versions - filled in by the build in dist/sw.js
// (scripts/vite-plugin-build-output.js). Don't edit them here.
// CACHE_VERSION changes with every build and holds the app itself.
// DATA_CACHE_VERSION only changes when files in public/bibles or public/data
// change, so downloaded Bibles survive deploys of new app code.
const CACHE_VERSION = 'sync.bible.dev';
const DATA_CACHE_VERSION = 'sync.bible.data.dev';
const CACHE_NAME = CACHE_VERSION;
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
						cacheName !== DATA_CACHE_NAME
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
