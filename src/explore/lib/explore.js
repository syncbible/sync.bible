// The logic of the page: which words can be followed, the verses they lead to,
// and how the verses on the map are linked.
//
// Verses are known by their ids, such as I Samuel.17.34, and words by their
// Strong's numbers. A map is { verses, active }: the ids of its verses in the
// order they were added, and the one that's shown, or null.
import { getReferenceFromString } from '../../lib/reference.js';
import { isStrongs } from '../../lib/word.js';
import { isVerse } from '../../map/lib/map-address.js';
import { getWordIndex } from '../../map/lib/shared-words.js';
import { getVerseId } from '../../map/lib/verse-map.js';

// Words in more verses than this, such as "said" and "land", are left out, or
// nearly every verse would be linked to every other.
export const MOST_VERSES = 600;

const EMPTY = { verses: [], active: null };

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
 * Get the words that can be followed. It takes a moment, so once for the page.
 *
 * @param {Object} text The books from original.json.
 * @return {Object} { versesWith, wordsAt, canFollow }: a Map of each word to
 *                  the ids of its verses in Bible order, a Map of each verse's
 *                  id to its words, the rarest first, and whether a word is one
 *                  of them.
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
	wordsAt.forEach( ( all ) =>
		all.sort(
			( a, b ) => versesWith.get( a ).length - versesWith.get( b ).length
		)
	);
	return {
		versesWith,
		wordsAt,
		canFollow: ( strongs ) => versesWith.has( strongs ),
	};
}

/**
 * @param {Object} words From getWords.
 * @param {string} a     A verse's id.
 * @param {string} b     Another's.
 * @return {string[]} The words they share, the rarest first.
 */
export function getShared( words, a, b ) {
	const others = new Set( words.wordsAt.get( b ) );
	return ( words.wordsAt.get( a ) || [] ).filter( ( strongs ) =>
		others.has( strongs )
	);
}

const getChapter = ( id ) => id.slice( 0, id.lastIndexOf( '.' ) );

/**
 * Follow a word to the other verses it's in.
 *
 * @param {Object}  words   From getWords.
 * @param {string}  strongs The word.
 * @param {?string} from    The id of the verse it's followed from, if any.
 * @return {Array} { id, words } for each verse, where words are those it shares
 *                 with the first verse. Those that share most come first, then
 *                 those that share rarer words. Verses in the same chapter are
 *                 last, as they're the same passage.
 */
export function findVerses( words, strongs, from ) {
	const ids = words.versesWith.get( strongs ) || [];
	if ( ! from ) {
		return ids.map( ( id ) => ( { id, words: [ strongs ] } ) );
	}
	const getRarity = ( shared ) =>
		shared.reduce(
			( sum, word ) =>
				sum - Math.log( words.versesWith.get( word ).length ),
			0
		);
	return ids
		.filter( ( id ) => id !== from )
		.map( ( id ) => {
			const shared = getShared( words, from, id );
			return {
				id,
				words: shared,
				isNear: getChapter( id ) === getChapter( from ),
				rarity: getRarity( shared ),
			};
		} )
		.sort(
			( a, b ) =>
				a.isNear - b.isNear ||
				b.words.length - a.words.length ||
				b.rarity - a.rarity
		)
		.map( ( { id, words: shared } ) => ( { id, words: shared } ) );
}

/**
 * @param {Object}   words From getWords.
 * @param {string[]} ids   The verses on the map.
 * @return {Array} { from, to, words } for each two that share any words, where
 *                 from was added before to.
 */
export function getLinks( words, ids ) {
	return ids.flatMap( ( from, index ) =>
		ids
			.slice( index + 1 )
			.map( ( to ) => ( {
				from,
				to,
				words: getShared( words, from, to ),
			} ) )
			.filter( ( link ) => link.words.length > 0 )
	);
}

/**
 * @param {Array}  links From getLinks.
 * @param {string} id    A verse's id.
 * @return {Array} { id, words } for each verse it's linked to, those that share
 *                 most first.
 */
export const getLinksOf = ( links, id ) =>
	links
		.filter( ( { from, to } ) => from === id || to === id )
		.map( ( { from, to, words } ) => ( {
			id: from === id ? to : from,
			words,
		} ) )
		.sort( ( a, b ) => b.words.length - a.words.length );

// How many verses are on the shortest path between any of some verses and
// another, both ends included, without going through one of them. 0 for none.
const getPathLength = ( links, start, ends, without ) => {
	const seen = new Set( [ start, without ] );
	let reached = [ start ];
	for ( let length = 1; reached.length; length++ ) {
		if ( reached.some( ( id ) => ends.includes( id ) ) ) {
			return length;
		}
		reached = reached.flatMap( ( id ) =>
			getLinksOf( links, id )
				.map( ( other ) => other.id )
				.filter( ( other ) => ! seen.has( other ) && seen.add( other ) )
		);
	}
	return 0;
};

/**
 * What's worth telling about a verse that was just added.
 *
 * @param {Array}  links From getLinks, with the new verse's.
 * @param {string} id    The new verse.
 * @param {string} from  The verse it was reached from.
 * @return {Object} { others, loop }: the other verses it's linked to, as
 *                  getLinksOf gives them, and how many verses are in the loop
 *                  it closes. Three verses that share a word aren't counted as
 *                  a loop, so it's 0 or at least 4.
 */
export function getNews( links, id, from ) {
	const others = getLinksOf( links, id ).filter(
		( other ) => other.id !== from
	);
	const path = getPathLength(
		links,
		from,
		others.map( ( other ) => other.id ),
		id
	);
	return { others, loop: path > 2 ? path + 1 : 0 };
}

export const addVerse = ( { verses }, id ) => ( {
	verses: verses.includes( id ) ? verses : [ ...verses, id ],
	active: id,
} );

export function removeVerse( { verses, active }, id ) {
	const left = verses.filter( ( other ) => other !== id );
	const before = Math.max( 0, verses.indexOf( id ) - 1 );
	return {
		verses: left,
		active: active === id ? left[ before ] ?? null : active,
	};
}

const isVerseId = ( id ) =>
	typeof id === 'string' && isVerse( getReferenceFromString( id ) );

/**
 * @param {?string} saved A map as JSON, from the browser's storage.
 * @return {Object} The map, or an empty one if it can't be read.
 */
export function readMap( saved ) {
	let map;
	try {
		map = JSON.parse( saved );
	} catch {
		return EMPTY;
	}
	if ( ! Array.isArray( map?.verses ) ) {
		return EMPTY;
	}
	const verses = [ ...new Set( map.verses.filter( isVerseId ) ) ];
	return {
		verses,
		active: verses.includes( map.active )
			? map.active
			: verses[ verses.length - 1 ] ?? null,
	};
}
