import bible from '../data/bible.js';
import { getReferenceFromString } from './reference.js';
import { getVerseId } from './verse-map.js';
import { isStrongs } from './word.js';

const { books, verses } = bible.Data;
const DEFAULT_VERSE = 'Genesis.1.1';

// How many of a word's verses to show at first, and to add each time.
export const VERSES_STEP = 40;

// Chapters with one more verse in the Hebrew and Greek text than in the list
// of verses.
const LONGER_CHAPTERS = { 'III John.1': 15, 'Revelation of John.12': 18 };

/**
 * @param {string} book
 * @return {number[]} How many verses each of the book's chapters has.
 */
const getVerseCounts = ( book ) =>
	( verses[ books.findIndex( ( [ name ] ) => name === book ) ] || [] ).map(
		( count, index ) =>
			LONGER_CHAPTERS[ `${ book }.${ index + 1 }` ] || count
	);

export const isVerse = ( { book, chapter, verse } ) =>
	verse >= 1 && verse <= getVerseCounts( book )[ chapter - 1 ];

// A word is its Strong's number, then how many of its verses to show if that's
// more than at first, such as G622.80.
const readItem = ( text ) => {
	const word = text.match( /^([HG]\d+)(?:\.(\d+))?$/i );
	if ( word ) {
		return {
			id: word[ 1 ].toUpperCase(),
			limit: Math.max( VERSES_STEP, Number( word[ 2 ] || 0 ) ),
		};
	}
	const reference = getReferenceFromString( text );
	return isVerse( reference )
		? { id: getVerseId( reference ), limit: VERSES_STEP }
		: null;
};

/**
 * Read what's open on the verse map from the page's address.
 *
 * @param {string} search Such as ?open=John.3.16,G2889. It can also be just a
 *                        verse, as in ?verse=John.3.16.
 * @return {Object} { opened, hasUnknown }, where opened is as getVerseMap takes
 *                  it, and hasUnknown is whether anything else was there.
 */
export function readOpened( search ) {
	const params = new URLSearchParams( search );
	const items = (
		params.get( 'open' ) ??
		params.get( 'verse' ) ??
		DEFAULT_VERSE
	)
		.split( ',' )
		.filter( Boolean )
		.map( readItem );
	const opened = new Map();
	items.filter( Boolean ).forEach( ( item ) => {
		if ( ! opened.has( item.id ) ) {
			opened.set( item.id, item );
		}
	} );
	return {
		opened: [ ...opened.values() ],
		hasUnknown: items.includes( null ),
	};
}

/**
 * @param {string} search The end of the page's address.
 * @return {boolean} Whether it's for the map in 3D.
 */
export const readIs3d = ( search ) =>
	new URLSearchParams( search ).get( 'view' ) === '3d';

/**
 * @param {Array}    opened         What's open, as getVerseMap takes it.
 * @param {Object=}  options
 * @param {boolean=} options.is3d   Whether the map is in 3D.
 * @return {string} The end of the page's address, which readOpened and readIs3d
 *                  read.
 */
export const writeOpened = ( opened, { is3d = false } = {} ) =>
	`?open=${ opened
		.map( ( { id, limit } ) =>
			encodeURIComponent(
				limit > VERSES_STEP && isStrongs( id )
					? `${ id }.${ limit }`
					: id
			).replaceAll( '%20', '+' )
		)
		.join( ',' ) }${ is3d ? '&view=3d' : '' }`;
