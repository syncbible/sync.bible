import { sortReferences } from './reference.js';

// How many hidden verses clicking a "…" shows.
const VERSES_TO_REVEAL = 3;

/**
 * The verses that use the words, each once. With more than one word and the
 * "Combine references" setting on overlap (the default), only verses using
 * more than one of the words; set to all, verses using any of them.
 *
 * @param {Object[]} uses              { word, reference } for each use, in any column.
 * @param {number}   wordCount         How many words are listed.
 * @param {string}   combineReferences The setting: 'overlap' or 'all'.
 * @return {string[]} The references, in Bible order.
 */
export const getWordListMatches = ( uses, wordCount, combineReferences ) => {
	const minWords = combineReferences === 'all' || wordCount < 2 ? 1 : 2;
	const wordsByReference = new Map();
	uses.forEach( ( { word, reference } ) => {
		if ( ! wordsByReference.has( reference ) ) {
			wordsByReference.set( reference, new Set() );
		}
		wordsByReference.get( reference ).add( word );
	} );
	return [ ...wordsByReference ]
		.filter( ( [ , words ] ) => words.size >= minWords )
		.map( ( [ reference ] ) => ( { reference } ) )
		.sort( sortReferences )
		.map( ( { reference } ) => reference );
};

/**
 * The verses to list in the word view: each match, the verse either side of
 * it within its chapter, and any verses the reader revealed in a chapter with
 * a match. (Another Bible may not use the word where the last one did.)
 *
 * @param {string[]} matches        References that use the word, e.g. John.3.16.
 * @param {string[]} revealed       References the reader chose to show too.
 * @param {Function} numberOfVerses Gives the number of verses in { book, chapter }.
 * @return {string[]} The references, each once, in Bible order.
 */
export const getWordListRows = ( matches, revealed, numberOfVerses ) => {
	const chapterOf = ( reference ) =>
		reference.split( '.' ).slice( 0, 2 ).join( '.' );
	const matchedChapters = new Set( matches.map( chapterOf ) );
	const shown = new Set(
		revealed.filter( ( reference ) =>
			matchedChapters.has( chapterOf( reference ) )
		)
	);
	matches.forEach( ( reference ) => {
		const [ book, chapter, verse ] = reference.split( '.' );
		const lastVerse = numberOfVerses( {
			book,
			chapter: parseInt( chapter, 10 ),
		} );
		shown.add( reference );
		[ parseInt( verse, 10 ) - 1, parseInt( verse, 10 ) + 1 ]
			.filter( ( number ) => number >= 1 && number <= lastVerse )
			.forEach( ( number ) =>
				shown.add( book + '.' + chapter + '.' + number )
			);
	} );
	return [ ...shown ]
		.map( ( reference ) => ( { reference } ) )
		.sort( sortReferences )
		.map( ( { reference } ) => reference );
};

/**
 * The verses to show when a "…" standing for verses from to to is clicked:
 * the 3 nearest the verse after the gap, or with fromStart the 3 nearest the
 * verse before it.
 *
 * @param {Object} gap { book, chapter, from, to, fromStart }.
 * @return {string[]} The references to reveal.
 */
export const getVersesToReveal = ( { book, chapter, from, to, fromStart } ) => {
	const first = fromStart
		? from
		: Math.max( from, to - VERSES_TO_REVEAL + 1 );
	const last = fromStart ? Math.min( to, from + VERSES_TO_REVEAL - 1 ) : to;
	const references = [];
	for ( let verse = first; verse <= last; verse++ ) {
		references.push( book + '.' + chapter + '.' + verse );
	}
	return references;
};
