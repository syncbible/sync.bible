import { getReferenceFromString } from '../../lib/reference.js';
import {
	getTaggedNumbers,
	getVerseEnglish,
	shortenWordings,
	trimSmallWords,
} from '../../map/lib/verse-english.js';
import {
	getOriginalParts,
	getTranslationParts,
} from '../../map/lib/verse-parts.js';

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

/**
 * A verse in Hebrew or Greek, to write out.
 *
 * @param {Object} data { text }, the books from original.json.
 * @param {string} id   The verse's id.
 * @return {Array} As getEnglishParts gives.
 */
export const getHebrewOrGreekParts = ( { text }, id ) =>
	getOriginalParts( getVerse( text, id ) ).map( ( part ) => ( {
		...part,
		numbers: part.strongs ? [ part.strongs ] : [],
	} ) );

/**
 * @param {Object} data    { kjv, usualEnglish }.
 * @param {string} id      A verse's id.
 * @param {string} strongs One of its words.
 * @return {string} What the word is translated as there, or usually if the KJV
 *                  doesn't say.
 */
export function getWording( { kjv, usualEnglish }, id, strongs ) {
	const wordings = getVerseEnglish( getVerse( kjv, id ) )[ strongs ];
	return wordings
		? shortenWordings( wordings )
		: usualEnglish[ strongs ] || strongs;
}

/**
 * A word that two verses share, in English.
 *
 * @param {Object} data    As in getWording.
 * @param {string} from    A verse's id.
 * @param {string} to      Another's.
 * @param {string} strongs The word.
 * @return {string} Such as "bear", or "kept → feed" if it's translated
 *                  differently.
 */
export function getSharedWording( data, from, to, strongs ) {
	const [ first, second ] = [ from, to ].map( ( id ) =>
		getWording( data, id, strongs )
	);
	return first.toLowerCase() === second.toLowerCase()
		? first
		: `${ first } → ${ second }`;
}
