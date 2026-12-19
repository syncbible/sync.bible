// The map of words: Strong's numbers in the middle of the cross reference
// map's circle, with a line to each verse they're in.
import bible from '../data/bible.js';
import { getStrongsColor } from '../components/strongs-color.js';
import { getReferencePosition } from './cross-references.js';
import { getFamily } from './word.js';

// The most words that English finds.
const MOST_FOUND = 12;

// Slashes divide a word from its prefixes and endings.
const getParts = ( lemma = '' ) => lemma.split( '/' );

/**
 * Find the verses a word is used in, in Bible order.
 *
 * @param {Object} text    The books from original.json.
 * @param {string} strongs The word's Strong's number, such as H1254.
 * @return {Array} { book, chapter, verse, count }, where count is how often
 *                 the word is in the verse.
 */
export function getWordVerses( text, strongs ) {
	const found = [];
	bible.Data.books.forEach( ( [ book ] ) => {
		text[ book ]?.forEach( ( verses, chapterIndex ) => {
			verses.forEach( ( words, verseIndex ) => {
				const count = ( words || [] ).filter( ( [ , lemma ] ) =>
					getParts( lemma ).includes( strongs )
				).length;
				if ( count ) {
					found.push( {
						book,
						chapter: chapterIndex + 1,
						verse: verseIndex + 1,
						count,
					} );
				}
			} );
		} );
	} );
	return found;
}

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
 * @param {Object[]} verses As getWordLines gives them.
 * @return {number[]} The positions of the verses two or more of the words are in.
 */
export function getMeetings( verses ) {
	return verses
		.filter( ( { words } ) => words.length > 1 )
		.map( ( { position } ) => position );
}

const escape = ( text ) => text.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );

/**
 * @param {string} query      English, such as "love".
 * @param {Object} dictionary Strong's dictionary.
 * @param {Object} families   The roots and links data, which has how often
 *                            each word is used.
 * @param {number} most       The most words to give.
 * @return {string[]} The Strong's numbers of words translated that way in the
 *                    KJV, most used first.
 */
export function findWords( query, dictionary, families, most = MOST_FOUND ) {
	const english = query.trim();
	if ( ! /\p{L}/u.test( english ) ) {
		return [];
	}
	const pattern = new RegExp(
		`(?<!\\p{L})${ escape( english ) }(?!\\p{L})`,
		'iu'
	);
	const uses = ( word ) => families?.[ word ]?.count ?? 0;
	return Object.keys( dictionary )
		.filter( ( word ) => pattern.test( dictionary[ word ].kjv_def || '' ) )
		.sort( ( a, b ) => uses( b ) - uses( a ) )
		.slice( 0, most );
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
