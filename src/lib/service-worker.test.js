import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(
	new URL( '../../public/sw.js', import.meta.url ),
	'utf8'
);

// Ask the service worker for a file it has an older copy of.
async function request( path, { version, offline = false } ) {
	const listeners = {};
	const origin = 'https://example.test';
	const context = vm.createContext( {
		URL,
		Request,
		Response,
		setTimeout,
		self: {
			location: { origin },
			addEventListener: ( type, listener ) =>
				( listeners[ type ] = listener ),
		},
		caches: {
			match: async () => new Response( 'cached' ),
			open: async () => ( { put: async () => {} } ),
		},
		fetch: async () => {
			if ( offline ) {
				throw new Error( 'offline' );
			}
			return new Response( 'network' );
		},
	} );
	vm.runInContext(
		version
			? source.replace(
					/const CACHE_VERSION = '[^']*';/,
					`const CACHE_VERSION = '${ version }';`
			  )
			: source,
		context
	);

	let response;
	listeners.fetch( {
		request: new Request( origin + path ),
		respondWith: ( promise ) => ( response = promise ),
	} );
	return ( await response ).text();
}

const APP_FILE = '/api/searchApi.js';

test( 'the dev server’s app files come from the network', async () => {
	assert.equal( await request( APP_FILE, {} ), 'network' );
	assert.equal( await request( APP_FILE, { offline: true } ), 'cached' );
} );

test( 'built app files and data come from the cache', async () => {
	const version = 'sync.bible.26.abc1234';
	assert.equal( await request( APP_FILE, { version } ), 'cached' );
	assert.equal( await request( '/bibles/KJV.json', { version } ), 'cached' );
	assert.equal( await request( '/bibles/KJV.json', {} ), 'cached' );
} );
