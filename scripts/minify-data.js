// Minify pretty-printed (indented) JSON in public/bibles and public/data.
// Files that are already on one line are left alone, so we don't rewrite
// hundreds of Bibles in git history for a tiny saving.
// Pretty-printing can make a Bible four times bigger (ESV: 38.6 MB -> 9.8 MB),
// which costs download time, cache space and parse time in the browser.
// Run with: npm run minify-data
import { readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { Buffer } from 'buffer';

const folders = [ './public/bibles', './public/data' ];
let saved = 0;

for ( const folder of folders ) {
	for ( const file of readdirSync( folder ) ) {
		if ( ! file.endsWith( '.json' ) ) {
			continue;
		}
		const path = join( folder, file );
		const raw = readFileSync( path, 'utf8' );
		if ( ! /\n[ \t]/.test( raw.slice( 0, 2000 ) ) ) {
			continue; // Not pretty-printed.
		}
		const minified = JSON.stringify( JSON.parse( raw ) );
		// Only bother if it saves at least 5%.
		if ( minified.length < raw.length * 0.95 ) {
			writeFileSync( path, minified );
			const before = Buffer.byteLength( raw );
			const after = Buffer.byteLength( minified );
			saved += before - after;
			console.log(
				`${ path }: ${ ( before / 1e6 ).toFixed( 1 ) } MB -> ${ (
					after / 1e6
				).toFixed( 1 ) } MB`
			);
		}
	}
}

console.log( `Saved ${ ( saved / 1e6 ).toFixed( 1 ) } MB` );
