// Make src/data/english-words.json, the English shown for each Hebrew and Greek
// word on the verse map: the King James Version's most common wording for it,
// or the first in Strong's dictionary for words the KJV text isn't tagged with.
// It's in src rather than public/data because changing public/data makes
// everyone download the Bibles they've saved again.
// Run with: node scripts/build-english-words.js
import { readFileSync, writeFileSync } from 'fs';
import { pathToFileURL } from 'url';

import { COMPANIONS, trimSmallWords } from '../src/lib/verse-english.js';

// Longer than this and it's a paraphrase, or has untagged words in it.
const MAX_WORDS = 3;

// Common words that the KJV text is hardly ever tagged with, where the few that
// are tagged give the wrong idea. H853 marks an object and has no English.
const FIXED = {
	G1510: 'be',
	G3588: 'the',
	H413: 'to',
	H428: 'these',
	H518: 'if',
	H575: 'where',
	H587: 'we',
	H589: 'I',
	H595: 'I',
	H905: 'alone',
	H1157: 'for',
	H1931: 'he',
	H1961: 'be',
	H1992: 'they',
	H2008: 'here',
	H3541: 'thus',
	H3651: 'so',
	H4310: 'who',
	H5668: 'because of',
	H5704: 'until',
	H5973: 'with',
	H8033: 'there',
};
const WITHOUT_ENGLISH = [ 'H853' ];

const add = ( counts, key, amount = 1 ) =>
	counts.set( key, ( counts.get( key ) || 0 ) + amount );

const getMostCommon = ( counts ) =>
	[ ...counts ].reduce( ( best, item ) =>
		item[ 1 ] > best[ 1 ] ? item : best
	)[ 0 ];

// "Wherefore" and "wherefore" are the same wording. Only names have capitals,
// which the dictionary shows, as any word can start a sentence.
const getWording = ( counts, { kjv_def: text } = {} ) => {
	const anyCase = new Map();
	counts.forEach( ( count, wording ) =>
		add( anyCase, wording.toLowerCase(), count )
	);
	const common = getMostCommon( anyCase );
	const written = getMostCommon(
		[ ...counts ].filter(
			( [ wording ] ) => wording.toLowerCase() === common
		)
	);
	const [ first ] = written.split( ' ' );
	const dictionaryWords = text?.match( /[\p{L}\p{M}]+/gu ) || [];
	const isName =
		! text ||
		dictionaryWords.includes( first ) ||
		( /\p{Lu}/u.test( text ) &&
			! dictionaryWords.includes( first.toLowerCase() ) );
	return isName ? written : common;
};

const getDictionaryWording = ( { kjv_def: text = '' } ) =>
	text
		.replace( /\[[^\]]*\]/g, '' )
		// Brackets can be inside brackets.
		.replace( /\([^()]*\)/g, '' )
		.replace( /\([^()]*\)/g, '' )
		.split( /[,;]/ )
		.map( ( part ) => part.replace( /[^\p{L}\p{M}’'\- ]/gu, '' ) )
		.map( ( part ) =>
			part.replace( /\s+/g, ' ' ).trim().replace( /^-|-$/g, '' )
		)
		.find( Boolean );

/**
 * @param {Object}  books      The books from KJV.json, whose verses are made of
 *                             [ text, numbers ].
 * @param {Object=} dictionary Strong's dictionary, by number.
 * @return {Object} The English for each Strong's number that has any.
 */
export function getEnglishWords( books, dictionary = {} ) {
	const wordings = new Map();
	Object.values( books )
		.flat( 2 )
		.forEach( ( verse ) =>
			( verse || [] ).forEach( ( [ text, lemma ] ) => {
				const numbers = ( lemma || '' )
					.split( ' ' )
					.filter( ( number ) => /^[HG]\d+$/.test( number ) );
				const own = numbers.filter(
					( number ) => ! COMPANIONS.includes( number )
				);
				const wording = trimSmallWords( text );
				// With more than one, there's no telling which is which.
				if (
					own.length === 1 &&
					wording &&
					wording.split( ' ' ).length <= MAX_WORDS
				) {
					if ( ! wordings.has( own[ 0 ] ) ) {
						wordings.set( own[ 0 ], new Map() );
					}
					add( wordings.get( own[ 0 ] ), wording );
				}
			} )
		);

	const words = { ...FIXED };
	wordings.forEach( ( counts, number ) => {
		words[ number ] ??= getWording( counts, dictionary[ number ] );
	} );
	Object.entries( dictionary ).forEach( ( [ number, entry ] ) => {
		const wording = getDictionaryWording( entry );
		if (
			! words[ number ] &&
			! WITHOUT_ENGLISH.includes( number ) &&
			wording
		) {
			words[ number ] = wording;
		}
	} );
	return words;
}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] || '' ).href ) {
	const read = ( path ) => JSON.parse( readFileSync( path, 'utf8' ) );
	const words = getEnglishWords(
		read( './public/bibles/KJV.json' ).books,
		read( './public/data/strongsDictionary.json' )
	);
	writeFileSync( './src/data/english-words.json', JSON.stringify( words ) );
	console.log(
		`Wrote the English for ${ Object.keys( words ).length } words`
	);
}
