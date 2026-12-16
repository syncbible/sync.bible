import bible from '../data/bible.js';
import { getReferenceFromString } from './reference.js';
import { isStrongs } from './word.js';

// Slashes divide a word from its prefixes and endings.
const getParts = ( lemma = '' ) => lemma.split( '/' );

/**
 * @param {Object} reference { book, chapter, verse }.
 * @return {string} The verse's id on the map, such as John.11.35.
 */
export const getVerseId = ( { book, chapter, verse } ) =>
	`${ book }.${ chapter }.${ verse }`;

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
			isStrongs( part )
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

// The most verses to add at once, as laying out more takes too long.
export const MOST_ADDED = 500;

/**
 * Work out how many of a word's verses to show when there are to be more: all of
 * them, unless that's too many to add.
 *
 * @param {Object} options
 * @param {number} options.limit How many the word shows now, as getVerseMap
 *                               takes it.
 * @param {number} options.left  How many of its verses aren't shown.
 * @param {number} options.total How many verses it's in.
 * @return {number} The new limit.
 */
export const getMoreLimit = ( { limit, left, total } ) =>
	left <= MOST_ADDED
		? // Not limit + left, as some can be there anyway and so not left.
		  total
		: limit + MOST_ADDED;

/**
 * Work out what's on the map: the open words and verses, and whatever they're
 * joined to. There's only ever one node for each word and
 * each verse, with a line to everything open that it's joined to.
 *
 * @param {Object}   options
 * @param {Array}    options.opened    The open nodes, each { id, limit }. Limit
 *                                     is how many other verses to show for a
 *                                     word.
 * @param {Function} options.getVerse  Gets a verse's words, as in
 *                                     original.json.
 * @param {Function} options.getVerses Gets the verses a Strong's number is in,
 *                                     as from getWordVerses.
 * @return {Object} { nodes, edges }. Each node is { id, isOpen } with either a
 *                  reference, or { strongs, forms } for a word and, if it's
 *                  open, left: how many of its verses aren't shown. Each edge
 *                  is { word, verse, count }, with the ids of its ends and how
 *                  often the word is in the verse.
 */
export function getVerseMap( { opened, getVerse, getVerses } ) {
	const nodes = new Map();
	const edges = new Map();
	const addNode = ( node ) => {
		if ( ! nodes.has( node.id ) ) {
			nodes.set( node.id, { ...node, isOpen: false } );
		}
		return nodes.get( node.id );
	};
	const addEdge = ( word, verse, count ) =>
		edges.set( `${ word } ${ verse }`, { word, verse, count } );

	const openVerse = ( reference ) => {
		const id = getVerseId( reference );
		addNode( { id, reference } ).isOpen = true;
		getVerseNodes( getVerse( reference ) ).forEach(
			( { id: word, strongs, forms, count } ) => {
				addNode( { id: word, strongs, forms } );
				addEdge( word, id, count );
			}
		);
	};

	const openIds = new Set( opened.map( ( { id } ) => id ) );
	const openWords = [];
	opened.forEach( ( { id, limit } ) => {
		if ( isStrongs( id ) ) {
			openWords.push( { id, limit, verses: getVerses( id ) } );
		} else {
			openVerse( getReferenceFromString( id ) );
		}
	} );
	openWords.forEach( ( { limit, verses } ) =>
		verses
			// Not counting the ones that are there anyway.
			.filter( ( reference ) => ! openIds.has( getVerseId( reference ) ) )
			.slice( 0, limit )
			.forEach( ( { book, chapter, verse } ) => {
				const reference = { book, chapter, verse };
				addNode( { id: getVerseId( reference ), reference } );
			} )
	);
	// Once every verse is there, as a word can be in one that's shown for
	// another reason.
	openWords.forEach( ( { id, verses } ) => {
		verses.forEach( ( reference ) => {
			const verse = getVerseId( reference );
			if ( nodes.has( verse ) ) {
				addEdge( id, verse, reference.count );
				// It's not there yet if the verse it was opened from has
				// closed.
				addNode(
					nodes.get( id ) ||
						getVerseNodes( getVerse( reference ) ).find(
							( word ) => word.id === id
						)
				);
			}
		} );
	} );

	openWords.forEach( ( { id, verses } ) => {
		const node = nodes.get( id );
		node.isOpen = true;
		node.left = verses.filter(
			( reference ) => ! nodes.has( getVerseId( reference ) )
		).length;
	} );
	return { nodes: [ ...nodes.values() ], edges: [ ...edges.values() ] };
}
