import bible from '../../data/bible.js';
import { getPassageRuns, widen } from './passages.js';
import { getReferenceFromString } from '../../lib/reference.js';
import { isStrongs } from '../../lib/word.js';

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
				const count = ( words || [] ).filter(
					( [ , lemma ] ) =>
						// Quicker than dividing up every word there is.
						lemma?.includes( strongs ) &&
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
 * joined to. There's only ever one node for each word and each verse, with a line
 * between every word and every verse on the map that has it.
 *
 * @param {Object}   options
 * @param {Array}    options.opened    The open nodes, each { id, limit }. Limit
 *                                     is how many other verses to show for a
 *                                     word.
 * @param {Function} options.getVerse  Gets a verse's words, as in
 *                                     original.json.
 * @param {Function} options.getVerses Gets the verses a Strong's number is in,
 *                                     as from getWordVerses.
 * @param {Function} options.getNearby Gets the verses in a verse's context, as
 *                                     getNearby gives them, whose words count
 *                                     as near it.
 * @param {Function} options.isRare    Whether a word, by its Strong's number,
 *                                     or null, is rare enough to show for an
 *                                     open verse. Open words always are.
 * @return {Object} { nodes, edges }. Each node is { id, isOpen } with either a
 *                  reference, or { strongs, forms } for a word and, if it's
 *                  open, left: how many of its verses aren't shown. Each edge
 *                  is { word, verse, count, distance }, with the ids of its
 *                  ends, how often the word is in the verse or the one near it,
 *                  and how many verses away it is: 0 if it's in the verse.
 */
export function getVerseMap( {
	opened,
	getVerse,
	getVerses,
	getNearby = () => [],
	isRare = () => true,
} ) {
	const openIds = new Set( opened.map( ( { id } ) => id ) );
	const nodes = new Map();
	const edges = new Map();
	const addNode = ( node ) => {
		if ( ! nodes.has( node.id ) ) {
			nodes.set( node.id, { ...node, isOpen: false } );
		}
		return nodes.get( node.id );
	};
	// The nearest, if the word is near the verse more than one way.
	const addEdge = ( word, verse, count, distance = 0 ) => {
		const key = `${ word } ${ verse }`;
		if ( ! ( edges.get( key )?.distance <= distance ) ) {
			edges.set( key, { word, verse, count, distance } );
		}
	};
	const addWords = ( id, reference, distance ) =>
		getVerseNodes( getVerse( reference ) ).forEach(
			( { id: word, strongs, forms, count } ) => {
				if ( ! openIds.has( word ) && ! isRare( strongs ) ) {
					return;
				}
				addNode( { id: word, strongs, forms } );
				addEdge( word, id, count, distance );
			}
		);

	const openVerse = ( reference ) => {
		const id = getVerseId( reference );
		addNode( { id, reference } ).isOpen = true;
		addWords( id, reference, 0 );
		getNearby( reference ).forEach( ( near ) =>
			addWords( id, near.reference, near.distance )
		);
	};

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
			// The verses near where it's used that are on the map.
			getNearby( reference ).forEach( ( near ) => {
				const verse = getVerseId( near.reference );
				if ( nodes.has( verse ) ) {
					addEdge( id, verse, reference.count, near.distance );
				}
			} );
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

	// The verses that are only there for an open word can have other words that
	// are on the map, which are only there for an open verse.
	[ ...nodes.values() ]
		.filter( ( { reference, isOpen } ) => reference && ! isOpen )
		.forEach( ( { id, reference } ) =>
			[ { reference, distance: 0 }, ...getNearby( reference ) ].forEach(
				( near ) =>
					getVerseNodes( getVerse( near.reference ) )
						.filter( ( word ) => nodes.has( word.id ) )
						.forEach( ( word ) =>
							addEdge( word.id, id, word.count, near.distance )
						)
			)
		);

	openWords.forEach( ( { id, verses } ) => {
		const node = nodes.get( id );
		node.isOpen = true;
		node.left = verses.filter(
			( reference ) => ! nodes.has( getVerseId( reference ) )
		).length;
	} );
	return { nodes: [ ...nodes.values() ], edges: [ ...edges.values() ] };
}

/**
 * The map with each passage's verses as one node: verses whose contexts touch,
 * within a book, are one passage. A verse in an open verse's passage goes with
 * the nearest open verse, which keeps its node; otherwise the passage is a node
 * of its own, by its middle verse, which is what opening it opens. With no
 * context, the map is as it was.
 *
 * @param {Object} map     { nodes, edges }, as getVerseMap gives them.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   getBook, as in widen, with getPosition and
 *                         getReference to go from a verse to where it is and
 *                         back.
 * @return {Object} { nodes, edges }, where each verse node has a range: the
 *                  first and last verses of its passage. Its edges are one
 *                  to each word, as near as the nearest, counting how often
 *                  the word is in each of its verses.
 */
export function groupVerseMap( map, context, bible ) {
	if ( ! context ) {
		return map;
	}
	// Not those that aren't in the list of verses, such as Revelation 22:21,
	// which stay as they are.
	const verses = map.nodes.filter(
		( { reference } ) => reference && bible.getPosition( reference ) >= 0
	);
	const positionOf = new Map(
		verses.map( ( node ) => [
			node.id,
			bible.getPosition( node.reference ),
		] )
	);
	const runs = getPassageRuns(
		widen(
			[ ...positionOf.values() ].sort( ( a, b ) => a - b ),
			context,
			bible
		),
		bible
	);
	const getRun = ( position ) =>
		runs.find( ( { start, end } ) => position >= start && position < end );
	// Which node each verse goes with, and the verses each one has.
	const groupOf = new Map();
	const members = new Map();
	const join = ( id, groupId ) => {
		groupOf.set( id, groupId );
		if ( ! members.has( groupId ) ) {
			members.set( groupId, [] );
		}
		members.get( groupId ).push( positionOf.get( id ) );
	};
	verses
		.filter( ( { isOpen } ) => isOpen )
		.forEach( ( { id } ) => join( id, id ) );
	verses
		.filter( ( { isOpen } ) => ! isOpen )
		.forEach( ( { id } ) => {
			const position = positionOf.get( id );
			const run = getRun( position );
			const open = verses
				.filter(
					( other ) =>
						other.isOpen &&
						getRun( positionOf.get( other.id ) ) === run
				)
				.sort(
					( a, b ) =>
						Math.abs( positionOf.get( a.id ) - position ) -
						Math.abs( positionOf.get( b.id ) - position )
				)[ 0 ];
			if ( open ) {
				join( id, open.id );
				return;
			}
			const middle = Math.floor( ( run.start + run.end - 1 ) / 2 );
			join( id, getVerseId( bible.getReference( middle ) ) );
		} );

	const nodes = new Map();
	map.nodes.forEach( ( node ) => {
		const groupId = groupOf.get( node.id );
		if ( ! groupId ) {
			nodes.set( node.id, node );
			return;
		}
		if ( nodes.has( groupId ) ) {
			return;
		}
		const covered = widen(
			members.get( groupId ).sort( ( a, b ) => a - b ),
			context,
			bible
		);
		const range = {
			first: bible.getReference( covered[ 0 ] ),
			last: bible.getReference( covered[ covered.length - 1 ] ),
		};
		nodes.set(
			groupId,
			node.isOpen
				? { ...node, range }
				: {
						id: groupId,
						reference: bible.getReference(
							Math.floor(
								( covered[ 0 ] +
									covered[ covered.length - 1 ] ) /
									2
							)
						),
						isOpen: false,
						range,
				  }
		);
	} );

	// One edge from a word to each node, as near as the nearest, counting the
	// verses the word is in.
	const edges = new Map();
	map.edges.forEach( ( edge ) => {
		const verse = groupOf.get( edge.verse ) ?? edge.verse;
		const key = `${ edge.word } ${ verse }`;
		const found = edges.get( key );
		if ( ! found || edge.distance < found.distance ) {
			edges.set( key, { ...edge, verse } );
		} else if ( edge.distance === 0 && found.distance === 0 ) {
			found.count += edge.count;
		}
	} );
	return { nodes: [ ...nodes.values() ], edges: [ ...edges.values() ] };
}
