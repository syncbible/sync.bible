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

// The most the slider goes up to, of how many verses a word can be in for its
// links to be shown, one verse at a time. It's more than any word is in, so it's
// every word.
export const MOST_VERSES = 7000;

// The slider's positions, from 1 verse at 0 to MOST_VERSES at the end. They
// grow by a share rather than a number, so there's as much room for 1 to 10 as
// for 700 to 7000.
export const SLIDER_STEPS = 1000;
const STEP_SHARE = Math.log( MOST_VERSES ) / SLIDER_STEPS;

/**
 * Where the slider is for a number of verses.
 *
 * @param {number} most From 1 to MOST_VERSES.
 * @return {number} From 0 to SLIDER_STEPS.
 */
export const getSliderPosition = ( most ) =>
	Math.round( Math.log( most ) / STEP_SHARE );

/**
 * The number of verses for where the slider is moved to. A step always changes
 * it, by at least one verse, so the slider never sticks where several positions
 * are the same whole number.
 *
 * @param {number} position From 0 to SLIDER_STEPS.
 * @param {number} most     The number before it was moved.
 * @return {number} From 1 to MOST_VERSES.
 */
export function getSliderMost( position, most ) {
	const was = getSliderPosition( most );
	if ( position === was ) {
		return most;
	}
	const next = Math.min(
		Math.max( Math.round( Math.exp( position * STEP_SHARE ) ), 1 ),
		MOST_VERSES
	);
	if ( position > was ) {
		return Math.max( next, Math.min( most + 1, MOST_VERSES ) );
	}
	return Math.min( next, Math.max( most - 1, 1 ) );
}
const DEFAULT_MOST = 250;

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
 *                  Bible), most (how many verses a word can be in for the verse
 *                  view to show it) and versions (the app's, for links back to
 *                  it).
 */
export function readMapPage( search ) {
	const params = new URLSearchParams( search );
	const view = params.get( 'view' );
	const most = Number( params.get( 'most' ) );
	return {
		...readOpened( search ),
		view: VIEWS.includes( view ) ? view : VIEWS[ 0 ],
		links: readLinks( params.get( 'links' ) ),
		isAll: params.get( 'all' ) === '1',
		most:
			Number.isInteger( most ) && most >= 1 && most <= MOST_VERSES
				? most
				: DEFAULT_MOST,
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
 * @param {number=}   page.most     From 1 to MOST_VERSES.
 * @param {string[]=} page.versions The app's versions.
 * @return {string} The end of the page's address, which readMapPage reads.
 */
export const writeMapPage = ( {
	opened,
	view = VIEWS[ 0 ],
	links = LINKS,
	isAll = false,
	most = DEFAULT_MOST,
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
		most !== DEFAULT_MOST && `most=${ most }`,
		versions.length > 0 && `versions=${ versions.join( ',' ) }`,
	]
		.filter( Boolean )
		.join( '&' );
