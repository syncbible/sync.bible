// Put back our corrections to Bibles that are converted from other people's
// files, as regenerating a Bible brings their mistakes back.
// Each file in scripts/data/corrections is named after a Bible, and lists the
// words as they are in the source ("from") and as they should be ("to"). If
// the source has changed, so the words aren't as expected, nothing is written.
// Run after regenerating a Bible with: npm run correct-bibles
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const isSame = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );

// Where these words are in the verse.
const findWords = ( verse, words ) =>
	verse
		.map( ( word, index ) => index )
		.filter( ( index ) =>
			isSame( verse.slice( index, index + words.length ), words )
		);

/**
 * Correct a Bible, or throw an error and leave it as it was.
 *
 * @param {Object}   bible       The Bible's JSON.
 * @param {Object[]} corrections The corrections to make.
 * @return {number} How many corrections it needed.
 */
export function correctBible( bible, corrections ) {
	const corrected = new Map();
	const problems = [];
	let count = 0;

	for ( const { book, chapter, verse, from, to } of corrections ) {
		const name = `${ book } ${ chapter }:${ verse }`;
		const verses = bible.books[ book ]?.[ chapter - 1 ];
		const words = corrected.get( name )?.words ?? verses?.[ verse - 1 ];
		if ( ! Array.isArray( words ) ) {
			problems.push( `${ name } is missing` );
			continue;
		}

		const places = findWords( words, from );
		if ( places.length === 1 ) {
			corrected.set( name, {
				verses,
				index: verse - 1,
				words: words.toSpliced( places[ 0 ], from.length, ...to ),
			} );
			count++;
		} else if ( places.length > 1 || ! findWords( words, to ).length ) {
			problems.push(
				`${ name } has ${ JSON.stringify( from ) } ` +
					`${ places.length } times, not once`
			);
		}
	}

	if ( problems.length ) {
		throw new Error( problems.join( '\n' ) );
	}
	for ( const { verses, index, words } of corrected.values() ) {
		verses[ index ] = words;
	}
	return count;
}

function main() {
	const folder = new URL( './data/corrections/', import.meta.url );
	for ( const file of readdirSync( folder ) ) {
		const path = new URL( `../public/bibles/${ file }`, import.meta.url );
		const bible = JSON.parse( readFileSync( path, 'utf8' ) );
		const corrections = JSON.parse(
			readFileSync( new URL( file, folder ), 'utf8' )
		);
		let count;
		try {
			count = correctBible( bible, corrections );
		} catch ( error ) {
			console.error( `${ file } was not corrected:\n${ error.message }` );
			process.exitCode = 1;
			continue;
		}
		if ( count ) {
			writeFileSync( path, JSON.stringify( bible ) );
		}
		console.log(
			`${ file }: ${ count } of ${ corrections.length } corrections needed`
		);
	}
}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ?? '' ).href ) {
	main();
}
