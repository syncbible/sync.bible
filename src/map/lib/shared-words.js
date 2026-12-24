// The verse view: the open verses linked to every other verse that shares one
// of their words, one link for each word.
import memoize from 'lodash/memoize.js';

import bible from '../../data/bible.js';
import referenceArray from '../../data/reference-array.js';
import { isStrongs } from '../../lib/word.js';

// Where each verse is in the Bible, by its short id, such as John.3.16 as
// Jn.3.16. Quicker than getReferencePosition for every verse.
const positions = new Map(
	referenceArray.map( ( reference, position ) => [ reference, position ] )
);
const getPosition = ( { book, chapter, verse } ) => {
	const names = bible.Data.books[ bible.getBookId( book ) - 1 ];
	return (
		positions.get(
			`${ names[ names.length - 1 ] }.${ chapter }.${ verse }`
		) ?? -1
	);
};

// A verse's Strong's numbers, each once, in the order they first appear.
// Hebrew prefixes are divided from their word by slashes.
const getNumbers = ( words = [] ) => [
	...new Set(
		words.flatMap( ( [ , lemma = '' ] ) =>
			lemma.split( '/' ).filter( ( part ) => isStrongs( part ) )
		)
	),
];

/**
 * @param {Object} text The books from original.json.
 * @return {Map} Each Strong's number to the verses it's in, once each, in Bible
 *               order: { reference, position }. Verses that have no place in
 *               the Bible's list of verses are left out.
 */
export function indexWordVerses( text ) {
	const index = new Map();
	bible.Data.books.forEach( ( [ book ] ) => {
		text[ book ]?.forEach( ( verses, chapterIndex ) => {
			verses.forEach( ( words, verseIndex ) => {
				const reference = {
					book,
					chapter: chapterIndex + 1,
					verse: verseIndex + 1,
				};
				const position = getPosition( reference );
				if ( position < 0 ) {
					return;
				}
				getNumbers( words || [] ).forEach( ( strongs ) => {
					if ( ! index.has( strongs ) ) {
						index.set( strongs, [] );
					}
					index.get( strongs ).push( { reference, position } );
				} );
			} );
		} );
	} );
	return index;
}

// It takes a moment, so once for the page, not each time a view is shown.
export const getWordIndex = memoize( indexWordVerses );

/**
 * @param {Object}  text    The books from original.json.
 * @param {?string} strongs A word's Strong's number. Words with no number can't
 *                          be counted, so they're only rare enough when any
 *                          number of verses will do.
 * @param {number}  uses    The most verses it can be in, or Infinity.
 * @return {boolean} Whether it's in that many verses or fewer.
 */
export const isRareWord = ( text, strongs, uses ) =>
	uses === Infinity ||
	( strongs !== null && getWordIndex( text ).get( strongs )?.length <= uses );
