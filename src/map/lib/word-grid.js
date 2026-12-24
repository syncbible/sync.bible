// The grid view: every word of the Bible as a block, in the order they're
// written.
import bible from '../../data/bible.js';
import { isStrongs } from '../../lib/word.js';

/**
 * @param {Object} text The books from original.json.
 * @return {Object} { numbers, blocks, verses }. A block's index is its word's
 *                  place in the Bible. numbers has each block's Strong's
 *                  number, or null if it hasn't one, blocks is a Map of each
 *                  number to its blocks, and verses is where each verse starts,
 *                  as { reference, start }.
 */
export function getWordGrid( text ) {
	const numbers = [];
	const blocks = new Map();
	const verses = [];
	bible.Data.allBooks.forEach( ( book ) => {
		text[ book ]?.forEach( ( chapter, chapterIndex ) => {
			chapter.forEach( ( words, verseIndex ) => {
				if ( ! words?.length ) {
					return;
				}
				verses.push( {
					reference: {
						book,
						chapter: chapterIndex + 1,
						verse: verseIndex + 1,
					},
					start: numbers.length,
				} );
				words.forEach( ( [ , lemma ] ) => {
					// Slashes divide a Hebrew word from its prefixes.
					const number =
						( lemma || '' ).split( '/' ).find( isStrongs ) || null;
					if ( number ) {
						if ( ! blocks.has( number ) ) {
							blocks.set( number, [] );
						}
						blocks.get( number ).push( numbers.length );
					}
					numbers.push( number );
				} );
			} );
		} );
	} );
	return { numbers, blocks, verses };
}

/**
 * @param {Array}  verses As getWordGrid gives them.
 * @param {number} index  A block's.
 * @return {Object} The block's verse: the last that starts at or before it.
 */
export function getBlockVerse( verses, index ) {
	let low = 0;
	let high = verses.length - 1;
	while ( low < high ) {
		const middle = Math.ceil( ( low + high ) / 2 );
		if ( verses[ middle ].start <= index ) {
			low = middle;
		} else {
			high = middle - 1;
		}
	}
	return verses[ low ];
}
