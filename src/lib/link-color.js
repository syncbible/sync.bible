// The colours of links on the cross reference map: red within a book, then
// through the rainbow the further apart the verses are.
import { getBookSpans, VERSE_COUNT } from './cross-reference-map.js';

export const WITHIN_BOOK = [ 226, 42, 52 ];

// Each colour, and the distance it's for as a share of the whole Bible. Not
// evenly spaced, so that from Genesis the Psalms are yellow and Malachi blue.
export const STOPS = [
	{ share: 0, color: [ 238, 88, 40 ] },
	{ share: 0.1, color: [ 242, 126, 32 ] },
	{ share: 0.48, color: [ 222, 178, 0 ] },
	{ share: 0.61, color: [ 52, 168, 83 ] },
	{ share: 0.74, color: [ 46, 127, 226 ] },
	{ share: 0.87, color: [ 138, 84, 226 ] },
	{ share: 1, color: [ 236, 76, 172 ] },
];

// Which book each verse is in.
const bookOf = new Uint8Array( VERSE_COUNT );
getBookSpans().forEach( ( { start, end }, index ) =>
	bookOf.fill( index, start, end )
);

/**
 * @param {number} from The position of a verse.
 * @param {number} to   The position of the verse it's linked to.
 * @return {Array} [ red, green, blue ], each from 0 to 255.
 */
export const getLinkColor = ( from, to ) => {
	if ( bookOf[ from ] === bookOf[ to ] ) {
		return WITHIN_BOOK;
	}
	const share = Math.abs( to - from ) / ( VERSE_COUNT - 1 );
	const next = STOPS.findIndex(
		( stop, index ) => index && share <= stop.share
	);
	const before = STOPS[ next - 1 ];
	const after = STOPS[ next ];
	const along = ( share - before.share ) / ( after.share - before.share );
	return before.color.map( ( part, index ) =>
		Math.round( part + ( after.color[ index ] - part ) * along )
	);
};

export const toCssColor = ( color ) => `rgb(${ color.join( ',' ) })`;
