import { needsSpaceBefore } from '../../lib/punctuation.js';
import { getTaggedNumbers } from './verse-english.js';
import { isStrongs } from '../../lib/word.js';

/**
 * A verse of the original text, to write out.
 *
 * @param {Array=} verse Its words, each [ text, lemma ], with slashes between a
 *                       word and its prefixes and endings.
 * @return {Array} { text, strongs, hasSpace } for each word, where strongs is
 *                 its Strong's number, or null if it hasn't one, and hasSpace is
 *                 whether there's a space before it.
 */
export const getOriginalParts = ( verse ) =>
	( verse || [] ).map( ( [ text, lemma ], index ) => ( {
		text: text.replaceAll( '/', '' ),
		strongs: ( lemma || '' ).split( '/' ).find( isStrongs ) || null,
		hasSpace: index > 0,
	} ) );

/**
 * A verse of a translation tagged with Strong's numbers, to write out.
 *
 * @param {Array=} verse Its phrases and punctuation, each [ text, numbers ].
 * @return {Array} As getOriginalParts gives. A phrase for several words has the
 *                 first one's number.
 */
export const getTranslationParts = ( verse ) =>
	( verse || [] ).map( ( [ text, lemma ], index, parts ) => ( {
		text,
		strongs: getTaggedNumbers( lemma )[ 0 ] || null,
		hasSpace: needsSpaceBefore( text, parts[ index - 1 ]?.[ 0 ] ),
	} ) );
