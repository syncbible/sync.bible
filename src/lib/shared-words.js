// The verse view: the open verses linked to every other verse that shares one
// of their words, one link for each word.
import bible from '../data/bible.js';
import referenceArray from '../data/reference-array.js';
import { isStrongs } from './word.js';

// Where each verse is in the Bible, by its short id, such as John.3.16 as
// Jn.3.16. Quicker than getReferencePosition for every verse.
const positions = new Map(
	referenceArray.map( ( reference, position ) => [ reference, position ] )
);
const getPosition = ( { book, chapter, verse } ) => {
	const names = bible.Data.books[ bible.getBookId( book ) - 1 ];
	return (
		positions.get(
			`${ names[ names.length - 1 ] }.${ chapter }.${ verse }`
		) ?? -1
	);
};

// A verse's Strong's numbers, each once, in the order they first appear.
// Hebrew prefixes are divided from their word by slashes.
const getNumbers = ( words = [] ) => [
	...new Set(
		words.flatMap( ( [ , lemma = '' ] ) =>
			lemma.split( '/' ).filter( ( part ) => isStrongs( part ) )
		)
	),
];

/**
 * @param {Object} text The books from original.json.
 * @return {Map} Each Strong's number to the verses it's in, once each, in Bible
 *               order: { reference, position }. Verses that have no place in
 *               the Bible's list of verses are left out.
 */
export function indexWordVerses( text ) {
	const index = new Map();
	bible.Data.books.forEach( ( [ book ] ) => {
		text[ book ]?.forEach( ( verses, chapterIndex ) => {
			verses.forEach( ( words, verseIndex ) => {
				const reference = {
					book,
					chapter: chapterIndex + 1,
					verse: verseIndex + 1,
				};
				const position = getPosition( reference );
				if ( position < 0 ) {
					return;
				}
				getNumbers( words || [] ).forEach( ( strongs ) => {
					if ( ! index.has( strongs ) ) {
						index.set( strongs, [] );
					}
					index.get( strongs ).push( { reference, position } );
				} );
			} );
		} );
	} );
	return index;
}

/**
 * @param {Object[]} references The open verses, each { book, chapter, verse }.
 * @param {Object}   text       The books from original.json.
 * @param {Map}      index      From indexWordVerses.
 * @param {number}   most       How many verses a word can be in to be shown.
 * @return {Object} { words, arcs, listed }. Words are the open verses' words,
 *                  each once: { strongs, count, isShown }, where count is how
 *                  many verses it's in. Arcs are { id, strongs, from, to,
 *                  reference, fan, fans }, one for each shown word two verses
 *                  share, where reference is the verse at the end, and fan is
 *                  which of the fans arcs between the same two verses it is.
 *                  Listed are the verses linked to: { reference, position,
 *                  words }, in Bible order.
 */
export function getSharedWordLinks( references, text, index, most ) {
	const own = references
		.map( ( reference ) => ( {
			reference,
			position: getPosition( reference ),
			numbers: getNumbers(
				text[ reference.book ]?.[ reference.chapter - 1 ]?.[
					reference.verse - 1
				] || []
			),
		} ) )
		.filter( ( { position } ) => position >= 0 );
	const ownPositions = new Set( own.map( ( { position } ) => position ) );

	const words = new Map();
	own.forEach( ( { numbers } ) =>
		numbers.forEach( ( strongs ) => {
			const count = index.get( strongs )?.length || 0;
			words.set( strongs, { strongs, count, isShown: count <= most } );
		} )
	);

	const arcs = new Map();
	const pairs = new Map();
	const listed = new Map();
	const list = ( reference, position, strongs ) => {
		if ( ! listed.has( position ) ) {
			listed.set( position, { reference, position, words: [] } );
		}
		const { words: inVerse } = listed.get( position );
		if ( ! inVerse.includes( strongs ) ) {
			inVerse.push( strongs );
		}
	};
	own.forEach( ( { reference: ownReference, position: from, numbers } ) =>
		numbers
			.filter( ( strongs ) => words.get( strongs ).isShown )
			.forEach( ( strongs ) =>
				index
					.get( strongs )
					?.forEach( ( { reference, position: to } ) => {
						const pair = `${ Math.min( from, to ) }-${ Math.max(
							from,
							to
						) }`;
						const id = `${ strongs }-${ pair }`;
						if ( to === from || arcs.has( id ) ) {
							return;
						}
						if ( ! pairs.has( pair ) ) {
							pairs.set( pair, [] );
						}
						const arc = { id, strongs, from, to, reference };
						pairs.get( pair ).push( arc );
						arcs.set( id, arc );
						list( reference, to, strongs );
						if ( ownPositions.has( to ) ) {
							list( ownReference, from, strongs );
						}
					} )
			)
	);
	pairs.forEach( ( between ) =>
		between.forEach( ( arc, fan ) =>
			Object.assign( arc, { fan, fans: between.length } )
		)
	);

	return {
		words: [ ...words.values() ],
		arcs: [ ...arcs.values() ],
		listed: [ ...listed.values() ].sort(
			( a, b ) => a.position - b.position
		),
	};
}
