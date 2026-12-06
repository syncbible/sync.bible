// After the build, add the parts of the app that are loaded on demand
// (translations, the cross reference table, the daily readings plan...) to the
// service worker's list of files to cache, so they work offline too.
import { readdirSync, readFileSync, writeFileSync } from 'fs';

const swPath = './dist/sw.js';
const alreadyCached = [ 'index.js', 'index.css' ];

const chunks = readdirSync( './dist/assets' )
	.filter( ( file ) => /\.(js|css)$/.test( file ) )
	.filter( ( file ) => ! alreadyCached.includes( file ) )
	.map( ( file ) => `'/assets/${ file }'` );

const sw = readFileSync( swPath, 'utf8' );
const updated = sw.replace(
	/\.\.\.\[[^\]]*\],/,
	`...[ ${ chunks.join( ', ' ) } ],`
);

if ( updated === sw && chunks.length > 0 ) {
	throw new Error( 'Could not find the chunk list in dist/sw.js' );
}

writeFileSync( swPath, updated );
console.log( `Added ${ chunks.length } files to the service worker cache list` );
