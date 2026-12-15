// What the cross reference map shows: a verse's links, laid out along the
// whole Bible. Places are counted in verses from Genesis 1:1, which is 0.
import bible from '../data/bible.js';
import referenceArray from '../data/reference-array.js';
import { getCrossReferences, getReferencePosition } from './cross-references.js';
import { getHashFromStateReference, getReferenceFromString } from './reference.js';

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

/**
 * @param {string} search The query string of the map's address.
 * @return {Object} { reference, versions }. The reference is null if it isn't
 *                  a verse in the Bible.
 */
export const readMapAddress = ( search ) => {
	const params = new URLSearchParams( search );
	const versions = ( params.get( 'versions' ) || '' )
		.split( ',' )
		.filter( ( version ) =>
			Object.hasOwn( bible.Data.supportedVersions, version )
		);
	return {
		reference: readVerse( params.get( 'verse' ) ),
		versions: versions.length ? versions : [ DEFAULT_VERSION ],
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
 * @return {Array} The marks with a labelX, from left to right. Those with the
 *                 highest counts, if there isn't room for them all.
 */
export const chooseLabels = ( marks, width, gap ) => {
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
	return groups
		.flatMap( ( { total, size } ) => Array( size ).fill( total / size ) )
		.map( ( start, index ) => ( {
			...chosen[ index ],
			labelX: Math.max( first, Math.min( start, last ) ) + index * gap,
		} ) );
};
