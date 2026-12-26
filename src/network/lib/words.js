// The words that can be in the network, and the verses they're in. Words are
// known by their Strong's numbers, and verses by ids such as I Samuel.17.34.
import { isStrongs } from '../../lib/word.js';
import { getWordIndex } from '../../map/lib/shared-words.js';
import { getVerseId } from '../../map/lib/verse-map.js';

// Words in more verses than this, such as "said" and "land", are left out, or
// nearly every verse would be linked to every other.
export const MOST_VERSES = 600;

// Whether part of a word is a noun, verb or adjective, from its morphology:
// Hebrew such as HC/Td/Ncbsa, after a letter for the language, with a part for
// each part of the lemma, or Greek such as N-NSM.
const isContent = ( morph, strongs, index ) =>
	strongs.startsWith( 'H' )
		? /^[NVA]/.test( morph.slice( 1 ).split( '/' )[ index ] || '' )
		: /^[NVA]-/.test( morph );

// The words that are usually a noun, verb or adjective.
const getContentWords = ( text ) => {
	const counts = new Map();
	Object.values( text )
		.flat( 2 )
		.forEach( ( verse ) =>
			( verse || [] ).forEach( ( [ , lemma = '', morph = '' ] ) =>
				lemma.split( '/' ).forEach( ( strongs, index ) => {
					if ( isStrongs( strongs ) ) {
						counts.set(
							strongs,
							( counts.get( strongs ) || 0 ) +
								( isContent( morph, strongs, index ) ? 1 : -1 )
						);
					}
				} )
			)
		);
	return new Set(
		[ ...counts.keys() ].filter( ( strongs ) => counts.get( strongs ) > 0 )
	);
};

/**
 * Get the words that can be in the network. It takes a moment, so once for the
 * page.
 *
 * @param {Object} text The books from original.json.
 * @return {Object} { versesWith, wordsAt }: a Map of each word to the ids of its
 *                  verses in Bible order, and a Map of each verse's id to its
 *                  words.
 */
export function getWords( text ) {
	const content = getContentWords( text );
	const versesWith = new Map();
	const wordsAt = new Map();
	getWordIndex( text ).forEach( ( verses, strongs ) => {
		if (
			verses.length < 2 ||
			verses.length > MOST_VERSES ||
			! content.has( strongs )
		) {
			return;
		}
		const ids = verses.map( ( { reference } ) => getVerseId( reference ) );
		versesWith.set( strongs, ids );
		ids.forEach( ( id ) => {
			if ( ! wordsAt.has( id ) ) {
				wordsAt.set( id, [] );
			}
			wordsAt.get( id ).push( strongs );
		} );
	} );
	return { versesWith, wordsAt };
}
