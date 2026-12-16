import bible from '../data/bible.js';

const STRONGS = /^[HG]\d+$/;

// Slashes divide a word from its prefixes and endings.
const getParts = ( lemma = '' ) => lemma.split( '/' );

/**
 * Work out the nodes to show for a verse: one for each different word, in the
 * order they first appear.
 *
 * Words are the same if they have the same Strong's number. Hebrew prefixes
 * are part of the word they're on. Some Hebrew words, such as בו (in him), are
 * only a prefix and an ending, with no number, so they're told apart by their
 * text.
 *
 * @param {Array=} verse The verse's words from original.json, each
 *                       [ text, lemma, morphology ].
 * @return {Array} { id, strongs, forms, count }, where strongs is null for a
 *                 word without a number, forms are the ways the word is
 *                 written in the verse, and count is how often it's there.
 */
export function getVerseNodes( verse = [] ) {
	const nodes = new Map();
	const add = ( id, strongs, form ) => {
		if ( ! nodes.has( id ) ) {
			nodes.set( id, { id, strongs, forms: [], count: 0 } );
		}
		const node = nodes.get( id );
		node.count++;
		if ( ! node.forms.includes( form ) ) {
			node.forms.push( form );
		}
	};

	verse.forEach( ( [ text, lemma ] ) => {
		const form = text.replaceAll( '/', '' );
		const numbers = getParts( lemma ).filter( ( part ) =>
			STRONGS.test( part )
		);
		if ( numbers.length ) {
			numbers.forEach( ( number ) => add( number, number, form ) );
		} else {
			add( form, null, form );
		}
	} );
	return [ ...nodes.values() ];
}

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
 * Share the room around the map between the words whose verses are showing,
 * so that they don't overlap. Each word has the room up to halfway to the next
 * one on either side.
 *
 * @param {number[]} angles Where each word is around the map, in radians.
 * @return {Array} The room each word has { before, after } its angle.
 */
export function getFanSectors( angles ) {
	const circle = 2 * Math.PI;
	// How far around to the nearest other word, or all the way if none.
	const getRoom = ( index, direction ) =>
		Math.min(
			circle,
			...angles
				.filter( ( _, otherIndex ) => otherIndex !== index )
				.map( ( other ) => {
					const turn = direction * ( other - angles[ index ] );
					return ( ( turn % circle ) + circle ) % circle;
				} )
		) / 2;
	return angles.map( ( _, index ) => ( {
		before: getRoom( index, -1 ),
		after: getRoom( index, 1 ),
	} ) );
}
