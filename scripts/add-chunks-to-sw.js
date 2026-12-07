// After the build, add every built script and stylesheet in dist/assets to the
// service worker's list of files to cache. Their names depend on the build
// (e.g. main.js, not index.js, since the word grid page was added), and a
// missing file would stop the new service worker installing, leaving visitors
// on the old version. This also covers the parts loaded on demand
// (translations, the cross reference table...), so they work offline too.
import { readdirSync, readFileSync, writeFileSync } from 'fs';

const swPath = './dist/sw.js';
const chunks = readdirSync( './dist/assets' )
	.filter( ( file ) => /\.(js|css)$/.test( file ) )
	.map( ( file ) => `'/assets/${ file }'` );

const sw = readFileSync( swPath, 'utf8' );
const updated = sw.replace(
	/\.\.\.\[[^\]]*\],/,
	`...[ ${ chunks.join( ', ' ) } ],`
);

if ( updated === sw ) {
	throw new Error( 'Could not find the file list in dist/sw.js' );
}

writeFileSync( swPath, updated );
console.log( `Added ${ chunks.length } files to the service worker cache list` );
