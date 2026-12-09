// Fills in the service worker's cache versions and file list at build time.
//
// Everything is written to dist/, so building never changes files in git.
//
// - CACHE_VERSION changes with every commit and holds the app itself.
// - DATA_CACHE_VERSION only changes when public/bibles or public/data change,
//   so people keep their downloaded Bibles across ordinary deploys. The app
//   reads the same value as __DATA_CACHE_VERSION__ (see src/actions/index.js).
// - The built scripts and styles in dist/assets are added to the list of files
//   to cache. Their names depend on the build, and a missing file would stop
//   the new service worker installing, leaving visitors on the old version.
//
// In the dev server both versions stay as 'dev', matching public/sw.js.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function git( args ) {
	try {
		return execSync( `git ${ args }`, { stdio: [ 'ignore', 'pipe', 'ignore' ] } )
			.toString()
			.trim();
	} catch {
		return null;
	}
}

function getVersions( command ) {
	if ( command === 'serve' ) {
		return {
			cacheVersion: 'sync.bible.dev',
			dataCacheVersion: 'sync.bible.data.dev',
		};
	}

	const { version } = JSON.parse( readFileSync( './public/manifest.json', 'utf8' ) );
	const cacheVersion = `sync.bible.${ version }.${ git( 'rev-parse --short HEAD' ) ?? Date.now() }`;

	const bibles = git( 'rev-parse --short HEAD:public/bibles' );
	const data = git( 'rev-parse --short HEAD:public/data' );
	const dataCacheVersion =
		bibles && data
			? `sync.bible.data.${ bibles }.${ data }`
			: `sync.bible.data.${ cacheVersion }`;

	return { cacheVersion, dataCacheVersion };
}

function replaceOrThrow( source, pattern, replacement ) {
	const updated = source.replace( pattern, replacement );
	if ( updated === source ) {
		throw new Error( `Could not find ${ pattern } in dist/sw.js` );
	}
	return updated;
}

export default function serviceWorker() {
	let versions;
	let outDir;
	let assets = [];

	return {
		name: 'sync-bible-service-worker',

		config( _config, { command } ) {
			versions = getVersions( command );
			return {
				define: {
					__DATA_CACHE_VERSION__: JSON.stringify( versions.dataCacheVersion ),
				},
			};
		},

		configResolved( config ) {
			outDir = config.build.outDir;
		},

		generateBundle( _options, bundle ) {
			assets = Object.keys( bundle ).filter( ( file ) => /\.(js|css)$/.test( file ) );
		},

		closeBundle() {
			if ( ! assets.length ) {
				return; // Dev server, or the build failed.
			}

			const swPath = join( outDir, 'sw.js' );
			let sw = readFileSync( swPath, 'utf8' );
			sw = replaceOrThrow(
				sw,
				/const CACHE_VERSION = ['"][^'"]*['"];/,
				`const CACHE_VERSION = '${ versions.cacheVersion }';`
			);
			sw = replaceOrThrow(
				sw,
				/const DATA_CACHE_VERSION = ['"][^'"]*['"];/,
				`const DATA_CACHE_VERSION = '${ versions.dataCacheVersion }';`
			);
			sw = replaceOrThrow(
				sw,
				/\.\.\.\[[^\]]*\],/,
				`...[ ${ assets.map( ( file ) => `'/${ file }'` ).join( ', ' ) } ],`
			);
			writeFileSync( swPath, sw );

			console.log(
				`Service worker: ${ versions.cacheVersion }, ${ versions.dataCacheVersion }, ${ assets.length } assets`
			);
		},
	};
}
