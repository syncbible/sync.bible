// What the cross reference map shows: a verse's links, laid out along the
// whole Bible. Places are counted in verses from Genesis 1:1, which is 0.
import isEqual from 'lodash/isEqual.js';
import uniqWith from 'lodash/uniqWith.js';

import bible from '../data/bible.js';
import referenceArray from '../data/reference-array.js';
import {
	getCrossReferences,
	getReferencePosition,
} from './cross-references.js';
import { parseStrongs } from './word-list.js';
import {
	getHashFromStateReference,
	getReferenceFromString,
} from './reference.js';

const DEFAULT_VERSION = 'KJV';
const FIRST_NEW_TESTAMENT_BOOK = 39;

export const VERSE_COUNT = referenceArray.length;

/**
 * @return {Array} Each book: { book, start, end, isNew }, where end is the
 *                 place after its last verse, and isNew is whether it's in the
 *                 New Testament.
 */
export const getBookSpans = () => {
	const spans = [];
	let code;
	referenceArray.forEach( ( reference, position ) => {
		const bookCode = reference.split( '.' )[ 0 ];
		if ( bookCode !== code ) {
			code = bookCode;
			spans.push( {
				book: bible.Data.books[ spans.length ][ 0 ],
				start: position,
				isNew: spans.length >= FIRST_NEW_TESTAMENT_BOOK,
			} );
		}
		spans[ spans.length - 1 ].end = position + 1;
	} );
	return spans;
};

/**
 * @param {Object} reference       { book, chapter, verse }.
 * @param {Array}  crossReferences The data in crossReferences.json.
 * @return {Array} Each verse linked to or from it, in Bible order:
 *                 { id, reference, position }.
 */
export const getLinks = ( reference, crossReferences ) => {
	const own = getReferencePosition( reference );
	const ids = getCrossReferences( { crossReferences }, reference ).map(
		( result ) => result.reference
	);
	// A verse and a range that starts there are the same link.
	return [ ...new Set( ids ) ]
		.map( ( id ) => {
			const linked = getReferenceFromString( id );
			return {
				id,
				reference: linked,
				position: getReferencePosition( linked ),
			};
		} )
		.filter( ( { position } ) => position !== own )
		.sort( ( a, b ) => a.position - b.position );
};

/**
 * @param {Array} references      The verses on the map, each { book, chapter,
 *                                verse }.
 * @param {Array} crossReferences The data in crossReferences.json.
 * @return {Object} { arcs, listed }. The arcs are each link, once: { id, from,
 *                  to, reference }, where from is the position of the verse on
 *                  the map, and the reference is for to, the verse it's linked
 *                  to. Listed is each linked verse, in Bible order: {
 *                  reference, position, from }, where from is the positions of
 *                  all those on the map that it's linked to.
 */
export const getVerseLinks = ( references, crossReferences ) => {
	const own = new Map(
		references.map( ( reference ) => [
			getReferencePosition( reference ),
			reference,
		] )
	);
	const arcs = new Map();
	const listed = new Map();
	const list = ( position, reference, from ) => {
		if ( ! listed.has( position ) ) {
			listed.set( position, { reference, position, from: [] } );
		}
		listed.get( position ).from.push( from );
	};
	own.forEach( ( ownReference, from ) =>
		getLinks( ownReference, crossReferences ).forEach(
			( { reference, position: to } ) => {
				const id = `${ from }-${ to }`;
				if ( arcs.has( id ) || arcs.has( `${ to }-${ from }` ) ) {
					return;
				}
				arcs.set( id, { id, from, to, reference } );
				list( to, reference, from );
				if ( own.has( to ) ) {
					list( from, ownReference, to );
				}
			}
		)
	);
	return {
		arcs: [ ...arcs.values() ],
		listed: [ ...listed.values() ].sort(
			( a, b ) => a.position - b.position
		),
	};
};

/**
 * @param {Array} crossReferences The data in crossReferences.json.
 * @return {Array} Each pair of linked verses in the Bible, once: { from, to },
 *                 their positions, where from is the earlier.
 */
export const getAllLinks = ( crossReferences ) => {
	const pairs = new Set();
	crossReferences.forEach( ( linked, position ) =>
		linked?.forEach( ( link ) => {
			// The start, if it's a range like "2-4".
			const other = parseInt( link );
			if ( other >= 0 && other !== position ) {
				pairs.add(
					Math.min( position, other ) * VERSE_COUNT +
						Math.max( position, other )
				);
			}
		} )
	);
	return [ ...pairs ]
		.sort( ( a, b ) => a - b )
		.map( ( pair ) => ( {
			from: Math.floor( pair / VERSE_COUNT ),
			to: pair % VERSE_COUNT,
		} ) );
};

const readVerse = ( text ) => {
	const [ , book, chapter, verse ] =
		/^(.+)\.(\d+)\.(\d+)$/.exec( text || '' ) || [];
	if ( ! bible.Data.books.some( ( [ name ] ) => name === book ) ) {
		return null;
	}
	const reference = {
		book,
		chapter: Number( chapter ),
		verse: Number( verse ),
	};
	return getReferencePosition( reference ) < 0 ? null : reference;
};

const ROMAN = { 1: 'i', 2: 'ii', 3: 'iii' };

// So that "1cor", "1 Cor" and "I Cor" are the same.
const simplifyBookName = ( name ) =>
	name
		.toLowerCase()
		.replace( /\s+/g, ' ' )
		.replace( /^([123]) ?/, ( _, number ) => `${ ROMAN[ number ] } ` );

/**
 * Unlike bible.parseReference, this doesn't guess at what it can't read.
 *
 * @param {string} text What's been typed, like "John 3:16" or "1 cor 13 4".
 * @return {?Object} The verse, or the first in a range. Null if it isn't one.
 */
export const parseVerse = ( text ) => {
	const [ , typed, first, second ] =
		/^([123]?\s*[a-z][a-z ]*?)\.?\s*(\d+)(?:[\s:.,v]+(\d+))?(?:\s*[-\u2013]\s*\d+)?$/i.exec(
			text.trim()
		) || [];
	if ( ! typed ) {
		return null;
	}
	const name = simplifyBookName( typed );
	if ( name.length < 2 ) {
		return null;
	}
	const { books, verses } = bible.Data;
	const findBook = ( isMatch ) =>
		books.findIndex( ( names ) =>
			names.some( ( other ) => isMatch( simplifyBookName( other ) ) )
		);
	let index = findBook( ( other ) => other === name );
	if ( index < 0 ) {
		index = findBook( ( other ) => other.startsWith( name ) );
	}
	// Only a book with one chapter can do without it, like Jude 5.
	if ( index < 0 || ( ! second && verses[ index ].length > 1 ) ) {
		return null;
	}
	const reference = {
		book: books[ index ][ 0 ],
		chapter: second ? Number( first ) : 1,
		verse: Number( second || first ),
	};
	return getReferencePosition( reference ) < 0 ? null : reference;
};

/**
 * @param {string} search The query string of the map's address.
 * @return {Object} { references, versions, isAll, words, isWords }. The
 *                  references are the verses to show, without any that aren't
 *                  in the Bible. isAll is whether to show every link in the
 *                  Bible. The words are Strong's numbers for the map of words,
 *                  and isWords is whether that's shown instead.
 */
export const readMapAddress = ( search ) => {
	const params = new URLSearchParams( search );
	const versions = ( params.get( 'versions' ) || '' )
		.split( ',' )
		.filter( ( version ) =>
			Object.hasOwn( bible.Data.supportedVersions, version )
		);
	const references = uniqWith(
		( params.get( 'verse' ) || '' )
			.split( ',' )
			.map( readVerse )
			.filter( Boolean ),
		isEqual
	);
	const words = [
		...new Set(
			( params.get( 'strongs' ) || '' )
				.split( ',' )
				.map( parseStrongs )
				.filter( Boolean )
		),
	];
	return {
		references,
		versions: versions.length ? versions : [ DEFAULT_VERSION ],
		isAll: params.get( 'all' ) === '1',
		words,
		// An address from a word's details has only words.
		isWords:
			params.get( 'view' ) === 'words' ||
			( ! params.has( 'view' ) &&
				words.length > 0 &&
				! references.length ),
	};
};

// The verse at a place in the Bible, the opposite of getReferencePosition.
export const getReferenceAt = ( position ) => {
	const [ code, chapter, verse ] = referenceArray[ position ].split( '.' );
	return {
		book: bible.Data.books[ bible.getBookId( code ) - 1 ][ 0 ],
		chapter: Number( chapter ),
		verse: Number( verse ),
	};
};

// As the main app has it in English, e.g. Psalm 23:1 rather than Psalms 23:1.
export const getVerseName = ( { book, chapter, verse } ) =>
	`${ bible.getTranslatedBookName(
		book,
		DEFAULT_VERSION
	) } ${ chapter }:${ verse }`;

// A passage in the main app, from the map's page.
export const getPassageAddress = ( reference, versions ) =>
	'../#' +
	getHashFromStateReference(
		versions.map( ( version ) => ( { ...reference, version } ) )
	);

/**
 * Space labels out so they don't overlap, each as near its mark as it can be.
 *
 * @param {Array}  marks Each thing to label: { x, count }.
 * @param {number} width The room for them all.
 * @param {number} gap   The least room between the middles of two labels.
 * @param {number} reach The furthest a label can be from its mark.
 * @return {Array} The marks with a labelX, from left to right. Those with the
 *                 highest counts, if there isn't room for them all.
 */
export const chooseLabels = ( marks, width, gap, reach = Infinity ) => {
	const chosen = [ ...marks ]
		.sort( ( a, b ) => b.count - a.count )
		.slice( 0, Math.floor( width / gap ) )
		.sort( ( a, b ) => a.x - b.x );

	// Labels that would overlap join a group, centred on its marks.
	const groups = [];
	chosen.forEach( ( { x }, index ) => {
		// Where the first label would go for this one to be at its mark.
		let group = { total: x - index * gap, size: 1 };
		while (
			groups.length &&
			groups.at( -1 ).total / groups.at( -1 ).size >
				group.total / group.size
		) {
			const previous = groups.pop();
			group = {
				total: previous.total + group.total,
				size: previous.size + group.size,
			};
		}
		groups.push( group );
	} );

	const first = gap / 2;
	const last = width - gap / 2 - ( chosen.length - 1 ) * gap;
	const labels = groups
		.flatMap( ( { total, size } ) => Array( size ).fill( total / size ) )
		.map( ( start, index ) => ( {
			...chosen[ index ],
			labelX: Math.max( first, Math.min( start, last ) ) + index * gap,
		} ) );
	if ( labels.some( ( { x, labelX } ) => Math.abs( x - labelX ) > reach ) ) {
		const least = chosen.reduce( ( a, b ) =>
			b.count < a.count ? b : a
		);
		return chooseLabels(
			chosen.filter( ( mark ) => mark !== least ),
			width,
			gap,
			reach
		);
	}
	return labels;
};
