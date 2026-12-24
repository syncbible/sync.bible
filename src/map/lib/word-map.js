// The map of words: Strong's numbers in the middle of a circle, with a line to
// each verse they're in.
import { getStrongsColor } from '../../components/strongs-color.js';
import { getReferencePosition } from '../../lib/cross-references.js';
import { getWordVerses } from './verse-map.js';
import { getFamily } from '../../lib/word.js';

/**
 * @param {string[]} words The Strong's numbers on the map.
 * @param {Object}   text  The books from original.json.
 * @return {Object} { verses, lines }. Each verse is { reference, position,
 *                  words }, once however many of the words are in it, in Bible
 *                  order. Each line is { id, strongs, position }, from a word
 *                  to a verse it's in.
 */
export function getWordLines( words, text ) {
	const verses = new Map();
	const lines = [];
	words.forEach( ( strongs ) => {
		getWordVerses( text, strongs ).forEach(
			( { book, chapter, verse } ) => {
				const reference = { book, chapter, verse };
				const position = getReferencePosition( reference );
				// A couple of verses aren't in the list of verses, so there's
				// nowhere to draw them.
				if ( position < 0 ) {
					return;
				}
				if ( ! verses.has( position ) ) {
					verses.set( position, { reference, position, words: [] } );
				}
				verses.get( position ).words.push( strongs );
				lines.push( {
					id: `${ strongs }-${ position }`,
					strongs,
					position,
				} );
			}
		);
	} );
	return {
		verses: [ ...verses.values() ].sort(
			( a, b ) => a.position - b.position
		),
		lines,
	};
}

/**
 * @param {string}  strongs            A Strong's number.
 * @param {string}  highlightWordsWith The main app's setting: 'family' to
 *                                     colour words by family.
 * @param {?Object} families           The roots and links data.
 * @return {string} The colour the main app highlights the word with.
 */
export function getWordColor( strongs, highlightWordsWith, families ) {
	const family =
		highlightWordsWith === 'family' && getFamily( strongs, families );
	return getStrongsColor( parseInt( ( family || strongs ).substring( 1 ) ) );
}

/**
 * @param {number} count   How many words.
 * @param {Object} centre  { x, y }.
 * @param {number} spacing The least distance between words.
 * @return {Array} { x, y } for each word: one in the middle, or several
 *                 around it, clockwise from the top.
 */
export function placeWords( count, centre, spacing ) {
	const radius =
		count > 1 ? spacing / ( 2 * Math.sin( Math.PI / count ) ) : 0;
	return Array.from( { length: count }, ( _, index ) => {
		const angle = ( index / count ) * Math.PI * 2;
		return {
			x: centre.x + Math.sin( angle ) * radius,
			y: centre.y - Math.cos( angle ) * radius,
		};
	} );
}

/**
 * The name of a link that a word makes to a verse, for when it's hovered.
 *
 * @param {string} verseName    Such as Isaiah 34:11.
 * @param {string} strongs      The word's Strong's number.
 * @param {Object} dictionary   Words by Strong's number, with their lemma.
 * @param {Object} usualEnglish Usual English by Strong's number.
 * @return {string} Such as Isaiah 34:11 · תֹּהוּ formless H8414.
 */
export const getLinkName = ( verseName, strongs, dictionary, usualEnglish ) =>
	`${ verseName } · ${ [
		dictionary?.[ strongs ]?.lemma,
		usualEnglish?.[ strongs ],
		strongs,
	]
		.filter( Boolean )
		.join( ' ' ) }`;

/**
 * @param {string[]} words   The words that make a link, strongest first.
 * @param {string[]} openIds The ids of what's open.
 * @return {string|undefined} The strongest that isn't open yet, if any.
 */
export const getNextWord = ( words, openIds ) =>
	words.find( ( strongs ) => ! openIds.includes( strongs ) );
