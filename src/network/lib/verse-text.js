import { getReferenceFromString } from '../../lib/reference.js';
import {
	getTaggedNumbers,
	getVerseEnglish,
	trimSmallWords,
} from '../../map/lib/verse-english.js';
import { getTranslationParts } from '../../map/lib/verse-parts.js';

const getVerse = ( books, id ) => {
	const { book, chapter, verse } = getReferenceFromString( id );
	return books[ book ]?.[ chapter - 1 ]?.[ verse - 1 ];
};

/**
 * A verse in English, to write out.
 *
 * @param {Object} data { kjv }, the KJV's books.
 * @param {string} id   The verse's id.
 * @return {Array} { text, hasSpace, numbers } for each phrase, where numbers are
 *                 the words it translates. A helper word that's apart from its
 *                 verb, such as the "shall" of "shall not walk", has none.
 */
export function getEnglishParts( { kjv }, id ) {
	const verse = getVerse( kjv, id );
	const english = getVerseEnglish( verse );
	return getTranslationParts( verse ).map( ( part, index ) => {
		const wording = trimSmallWords( part.text ).toLowerCase();
		return {
			...part,
			numbers: getTaggedNumbers( verse[ index ][ 1 ] ).filter(
				( strongs ) =>
					english[ strongs ]?.some(
						( other ) => other.toLowerCase() === wording
					)
			),
		};
	} );
}
