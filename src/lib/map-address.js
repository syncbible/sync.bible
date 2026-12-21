import bible from '../data/bible.js';
import { getReferenceFromString } from './reference.js';
import { getVerseId } from './verse-map.js';
import { isStrongs } from './word.js';

const { books, verses } = bible.Data;
const DEFAULT_VERSE = 'Genesis.1.1';

// How many of a word's verses to show at first.
export const FIRST_VERSES = 40;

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
			limit: Math.max( FIRST_VERSES, Number( word[ 2 ] || 0 ) ),
		};
	}
	const reference = getReferenceFromString( text );
	return isVerse( reference )
		? { id: getVerseId( reference ), limit: FIRST_VERSES }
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

// How many verses either side of a verse count as its context, and the least
// strength of a link from an open verse to a passage to show, as a percentage
// of its strongest.
export const DEFAULT_CONTEXT = 2;
export const MOST_CONTEXT = 10;
export const DEFAULT_STRENGTH = 60;

// A number from the address, or null if there isn't one.
const readNumber = ( text ) =>
	text === null || text.trim() === '' ? null : Number( text );

// The ways to show what's open: a map of nodes in 2D or 3D, or every verse in
// the Bible around a circle or along a line. The first is the default.
const VIEWS = [ '2d', '3d', 'circle', 'line', 'venn' ];
// What the circle and line can show: the open verses' cross references, and
// links made by words, from the open words to where they're used, and from the
// open verses to the verses that share their words. Both, by default.
const LINKS = [ 'references', 'words' ];

// None if it's empty, and both if it's missing or has neither.
const readLinks = ( text ) => {
	if ( text === '' ) {
		return [];
	}
	const links = LINKS.filter( ( kind ) =>
		( text || '' ).split( ',' ).includes( kind )
	);
	return links.length ? links : LINKS;
};

/**
 * Read the map page from its address.
 *
 * @param {string} search Such as ?open=John.3.16,G26&view=circle&links=words.
 * @return {Object} { opened, hasUnknown } as readOpened gives them, and view,
 *                  links, isAll (whether to show every cross reference in the
 *                  Bible), context (how many verses either side count as near a
 *                  verse), strength (the weakest link to a passage to show, as
 *                  a percentage of the strongest) and versions (the app's, for
 *                  links back to it).
 */
export function readMapPage( search ) {
	const params = new URLSearchParams( search );
	const view = params.get( 'view' );
	const context = readNumber( params.get( 'context' ) );
	const strength = readNumber( params.get( 'strength' ) );
	return {
		...readOpened( search ),
		view: VIEWS.includes( view ) ? view : VIEWS[ 0 ],
		links: readLinks( params.get( 'links' ) ),
		isAll: params.get( 'all' ) === '1',
		context:
			Number.isInteger( context ) &&
			context >= 0 &&
			context <= MOST_CONTEXT
				? context
				: DEFAULT_CONTEXT,
		strength:
			Number.isInteger( strength ) && strength >= 1 && strength <= 100
				? strength
				: DEFAULT_STRENGTH,
		versions: ( params.get( 'versions' ) || '' )
			.split( ',' )
			.filter( ( version ) =>
				Object.hasOwn( bible.Data.supportedVersions, version )
			),
	};
}

/**
 * @param {Object}    page
 * @param {Array}     page.opened   What's open, as getVerseMap takes it.
 * @param {string=}   page.view     One of VIEWS.
 * @param {string[]=} page.links   Some of LINKS.
 * @param {boolean=}  page.isAll    Whether to show every cross reference.
 * @param {number=}   page.context  From 0 to MOST_CONTEXT.
 * @param {number=}   page.strength From 1 to 100.
 * @param {string[]=} page.versions The app's versions.
 * @return {string} The end of the page's address, which readMapPage reads.
 */
export const writeMapPage = ( {
	opened,
	view = VIEWS[ 0 ],
	links = LINKS,
	isAll = false,
	context = DEFAULT_CONTEXT,
	strength = DEFAULT_STRENGTH,
	versions = [],
} ) =>
	[
		`?open=${ opened
			.map( ( { id, limit } ) =>
				encodeURIComponent(
					limit > FIRST_VERSES && isStrongs( id )
						? `${ id }.${ limit }`
						: id
				).replaceAll( '%20', '+' )
			)
			.join( ',' ) }`,
		view !== VIEWS[ 0 ] && `view=${ view }`,
		links.length < LINKS.length &&
			`links=${ LINKS.filter( ( kind ) => links.includes( kind ) ).join(
				','
			) }`,
		isAll && 'all=1',
		context !== DEFAULT_CONTEXT && `context=${ context }`,
		strength !== DEFAULT_STRENGTH && `strength=${ strength }`,
		versions.length > 0 && `versions=${ versions.join( ',' ) }`,
	]
		.filter( Boolean )
		.join( '&' );
