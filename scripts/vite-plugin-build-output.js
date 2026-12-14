// Builds dist/ around Vite's output:
//
// 1. Copies public/ into dist/, but hard-links the Bibles instead of copying
//    them. They're about 4.5 GB, so copying them took most of the build time
//    and doubled the disk space. Links are instant and take no extra space.
//    (GitHub Pages' upload step follows hard links, so the deploy is the same.)
// 2. Fills in the service worker's cache versions and file list in dist/sw.js.
//
// Everything is written to dist/, so building never changes files in git.
//
// - CACHE_VERSION changes with every commit and holds the app itself.
// - DATA_CACHE_VERSION only changes when public/bibles or public/data change,
//   so people keep their downloaded Bibles across ordinary deploys. The app
//   reads the same value as __DATA_CACHE_VERSION__ (see src/actions/index.js).
// - The built scripts and styles in dist/assets are added to the list of files
//   to cache. Their names have hashes, so they change with every build, and a
//   missing file would stop the new service worker installing, leaving
//   visitors on the old version.
//
// In the dev server both versions stay as 'dev', matching public/sw.js.
import { execSync } from 'node:child_process';
import {
	cpSync,
	linkSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

// Folders in public/ that are linked rather than copied.
const LINKED_FOLDERS = [ 'bibles' ];

function git( args ) {
	try {
		return execSync( `git ${ args }`, {
			stdio: [ 'ignore', 'pipe', 'ignore' ],
		} )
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

	const { version } = JSON.parse(
		readFileSync( './public/manifest.json', 'utf8' )
	);
	const cacheVersion = `sync.bible.${ version }.${
		git( 'rev-parse --short HEAD' ) ?? Date.now()
	}`;

	const bibles = git( 'rev-parse --short HEAD:public/bibles' );
	const data = git( 'rev-parse --short HEAD:public/data' );
	const dataCacheVersion =
		bibles && data
			? `sync.bible.data.${ bibles }.${ data }`
			: `sync.bible.data.${ cacheVersion }`;

	return { cacheVersion, dataCacheVersion };
}

function linkFolder( from, to ) {
	mkdirSync( to, { recursive: true } );
	for ( const entry of readdirSync( from, { withFileTypes: true } ) ) {
		const source = join( from, entry.name );
		const target = join( to, entry.name );
		if ( entry.isDirectory() ) {
			linkFolder( source, target );
			continue;
		}
		try {
			linkSync( source, target );
		} catch {
			// Different drive, or the file system doesn't support links.
			cpSync( source, target );
		}
	}
}

function copyPublicDir( publicDir, outDir ) {
	cpSync( publicDir, outDir, {
		recursive: true,
		filter: ( source ) =>
			! LINKED_FOLDERS.some(
				( folder ) => source === join( publicDir, folder )
			),
	} );
	for ( const folder of LINKED_FOLDERS ) {
		linkFolder( join( publicDir, folder ), join( outDir, folder ) );
	}
}

function replaceOrThrow( source, pattern, replacement ) {
	const updated = source.replace( pattern, replacement );
	if ( updated === source ) {
		throw new Error( `Could not find ${ pattern } in dist/sw.js` );
	}
	return updated;
}

export default function buildOutput() {
	let versions;
	let outDir;
	let publicDir;
	let write;
	let assets = [];

	return {
		name: 'sync-bible-build-output',

		config( _config, { command } ) {
			versions = getVersions( command );
			return {
				// Done in closeBundle instead, so the Bibles can be linked.
				build: { copyPublicDir: false },
				define: {
					__DATA_CACHE_VERSION__: JSON.stringify(
						versions.dataCacheVersion
					),
				},
			};
		},

		configResolved( config ) {
			outDir = config.build.outDir;
			publicDir = config.publicDir;
			write = config.build.write;
		},

		generateBundle( _options, bundle ) {
			assets = Object.keys( bundle ).filter( ( file ) =>
				/\.(js|css)$/.test( file )
			);
		},

		closeBundle() {
			if ( ! assets.length || ! write ) {
				return; // Dev server, the build failed, or nothing was written.
			}

			copyPublicDir( publicDir, outDir );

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
				`...[ ${ assets
					.map( ( file ) => `'/${ file }'` )
					.join( ', ' ) } ],`
			);
			writeFileSync( swPath, sw );

			console.log(
				`Service worker: ${ versions.cacheVersion }, ${ versions.dataCacheVersion }, ${ assets.length } assets`
			);
		},
	};
}
