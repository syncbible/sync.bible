/**
 * Move Strong's grammar codes out of a Bible's Strong's numbers.
 *
 * Some modules put a verb's grammar code with its Strong's numbers, as in
 * "H1254 H8804" or "G1080 G5656", so the app looks the code up as if it was a
 * word. The KJV keeps them in a third field instead: ["created", "H1254",
 * "TH8804"]. This does the same:
 *
 *   node scripts/move-grammar-codes.js <version> ...
 *
 * - Hebrew codes are H8675–H8999 and Greek codes G5625–G5999, as Strong's
 *   dictionaries stop at H8674 and G5624. The Chinese Bibles' prefixes, such
 *   as H9002, are kept.
 * - The codes keep their order, and go before any grammar the word had.
 * - Only the tags change, never the text, and each file keeps its spacing.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const BIBLES = new URL( '../public/bibles/', import.meta.url );

/** "TH8804" for a Hebrew or Greek grammar code, otherwise null. */
function grammarCode( part ) {
	const match = /^T?([HG])(\d+)$/.exec( part );
	if ( ! match ) {
		return null;
	}
	const number = Number( match[ 2 ] );
	const [ first, last ] =
		match[ 1 ] === 'H' ? [ 8675, 8999 ] : [ 5625, 5999 ];
	return number >= first && number <= last
		? `T${ match[ 1 ] }${ number }`
		: null;
}

/** The word with its grammar codes moved to the third field. */
export function moveGrammarCodes( word ) {
	if ( typeof word[ 1 ] !== 'string' ) {
		return word;
	}
	const parts = word[ 1 ].split( ' ' );
	const codes = parts.map( grammarCode ).filter( Boolean );
	if ( ! codes.length ) {
		return word;
	}
	const [ text, , morph, ...rest ] = word;
	return [
		text,
		parts.filter( ( part ) => ! grammarCode( part ) ).join( ' ' ),
		[ ...codes, ...( morph ? [ morph ] : [] ) ].join( ' ' ),
		...rest,
	];
}

function spaced( value ) {
	if ( Array.isArray( value ) ) {
		return '[' + value.map( spaced ).join( ', ' ) + ']';
	}
	if ( value && typeof value === 'object' ) {
		return (
			'{' +
			Object.entries( value )
				.map(
					( [ key, item ] ) =>
						JSON.stringify( key ) + ': ' + spaced( item )
				)
				.join( ', ' ) +
			'}'
		);
	}
	return JSON.stringify( value );
}

/**
 * The value as JSON, spaced like raw: the converter writes ", " and ": ",
 * other files have no spaces.
 */
export function stringifyLike( raw, value ) {
	const json = /^\{"[^"]*": /.test( raw )
		? spaced( value )
		: JSON.stringify( value );
	return raw.endsWith( '\n' ) ? json + '\n' : json;
}

function moveBible( bible ) {
	let moved = 0;
	for ( const chapters of Object.values( bible.books ) ) {
		for ( const verses of chapters ) {
			for ( const verse of verses ) {
				if ( ! Array.isArray( verse ) ) {
					continue;
				}
				verse.forEach( ( word, index ) => {
					if ( ! Array.isArray( word ) ) {
						return;
					}
					const changed = moveGrammarCodes( word );
					if ( changed !== word ) {
						verse[ index ] = changed;
						moved++;
					}
				} );
			}
		}
	}
	return moved;
}

function main( versions ) {
	if ( ! versions.length ) {
		console.error(
			'Usage: node scripts/move-grammar-codes.js <version> ...'
		);
		process.exit( 1 );
	}
	for ( const version of versions ) {
		const path = new URL( `${ version }.json`, BIBLES );
		const raw = readFileSync( path, 'utf8' );
		const bible = JSON.parse( raw );
		if ( stringifyLike( raw, bible ) !== raw ) {
			throw new Error( `${ version } would change its spacing` );
		}
		const moved = moveBible( bible );
		writeFileSync( path, stringifyLike( raw, bible ) );
		console.log( `${ version }: moved the codes of ${ moved } words` );
	}
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	main( process.argv.slice( 2 ) );
}
