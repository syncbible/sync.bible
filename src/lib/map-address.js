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

// How many verses either side of a verse count as its context.
export const DEFAULT_CONTEXT = 0;
export const MOST_CONTEXT = 10;
// How many verses a word of an open verse can be in to be shown in the nodes, or
// to link it to other verses in the arcs: the steps to choose from, rarest first,
// up to any number.
export const USES = [ 5, 10, 20, 50, 100, 200, 500, 1000, Infinity ];
// For the arcs, as common words link nearly every verse. The nodes start with all
// of a verse's words.
export const DEFAULT_USES = 50;
const getDefaultUses = ( view ) =>
	view === 'arcs' ? DEFAULT_USES : Infinity;

// A number from the address, or null if there isn't one.
const readNumber = ( text ) =>
	text === null || text.trim() === '' ? null : Number( text );

// The ways to show what's open, each with the shapes it can take: a map of
// nodes in 2D or 3D, arcs across every verse in the Bible around a circle or
// along a line, a Venn diagram of the open words as circles or rectangles, or a
// grid of every word in the Bible, which has only the one shape. The first of
// each is the default.
const VIEWS = {
	nodes: [ '2d', '3d' ],
	arcs: [ 'circle', 'line' ],
	venn: [ 'circles', 'rectangles' ],
	grid: [],
};
const DEFAULT_VIEW = 'nodes';
// The views from before they had shapes, as the view and shape they are now.
const OLD_VIEWS = {
	'2d': [ 'nodes', '2d' ],
	'3d': [ 'nodes', '3d' ],
	circle: [ 'arcs', 'circle' ],
	line: [ 'arcs', 'line' ],
};

// The view, and a shape it has: its first if it's not given or not its own, or
// null if it has none.
const readView = ( view, shape ) => {
	if ( OLD_VIEWS[ view ] ) {
		return OLD_VIEWS[ view ];
	}
	const known = Object.hasOwn( VIEWS, view || '' ) ? view : DEFAULT_VIEW;
	return [
		known,
		VIEWS[ known ].includes( shape ) ? shape : VIEWS[ known ][ 0 ] ?? null,
	];
};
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
 * @param {string} search Such as ?open=John.3.16,G26&view=arcs&shape=line&links=words.
 * @return {Object} { opened, hasUnknown } as readOpened gives them, and view,
 *                  links, shape (the view's), isAll (whether to show every cross reference in the
 *                  Bible), context (how many verses either side count as near a
 *                  verse), uses (how many verses an open verse's words can
 *                  be in to be shown or link it to others) and versions (the app's, for links
 *                  back to it).
 */
export function readMapPage( search ) {
	const params = new URLSearchParams( search );
	const [ view, shape ] = readView(
		params.get( 'view' ),
		params.get( 'shape' )
	);
	const context = readNumber( params.get( 'context' ) );
	const uses =
		params.get( 'uses' ) === 'all'
			? Infinity
			: readNumber( params.get( 'uses' ) );
	return {
		...readOpened( search ),
		view,
		links: readLinks( params.get( 'links' ) ),
		shape,
		isAll: params.get( 'all' ) === '1',
		context:
			Number.isInteger( context ) &&
			context >= 0 &&
			context <= MOST_CONTEXT
				? context
				: DEFAULT_CONTEXT,
		uses: USES.includes( uses ) ? uses : getDefaultUses( view ),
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
 * @param {string=}   page.shape    One of its view's shapes.
 * @param {boolean=}  page.isAll    Whether to show every cross reference.
 * @param {number=}   page.context  From 0 to MOST_CONTEXT.
 * @param {number=}   page.uses     One of USES.
 * @param {string[]=} page.versions The app's versions.
 * @return {string} The end of the page's address, which readMapPage reads.
 */
export const writeMapPage = ( {
	opened,
	view = DEFAULT_VIEW,
	links = LINKS,
	shape,
	isAll = false,
	context = DEFAULT_CONTEXT,
	uses = getDefaultUses( view ),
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
		view !== DEFAULT_VIEW && `view=${ view }`,
		// Not its first, nor one of another view's.
		VIEWS[ view ]?.slice( 1 ).includes( shape ) && `shape=${ shape }`,
		links.length < LINKS.length &&
			`links=${ LINKS.filter( ( kind ) => links.includes( kind ) ).join(
				','
			) }`,
		isAll && 'all=1',
		context !== DEFAULT_CONTEXT && `context=${ context }`,
		uses !== getDefaultUses( view ) &&
			`uses=${ uses === Infinity ? 'all' : uses }`,
		versions.length > 0 && `versions=${ versions.join( ',' ) }`,
	]
		.filter( Boolean )
		.join( '&' );

/**
 * Keep the settings of the view that's showing, for when it's gone back to.
 *
 * @param {Object} remembered Each view's settings so far, by view.
 * @param {Object} page       As readMapPage gives it.
 * @return {Object} The same with this view's settings as they are now.
 */
export const rememberView = (
	remembered,
	{ view, shape, links, isAll, context, uses }
) => ( {
	...remembered,
	[ view ]: { shape, links, isAll, context, uses },
} );

/**
 * @param {Object} remembered As rememberView gives it.
 * @param {string} view       One of VIEWS.
 * @return {Object} What to change on the page to show the view as it was last,
 *                  or as it starts if it hasn't been shown.
 */
export const getViewSettings = ( remembered, view ) => {
	const settings = {
		shape: null,
		links: LINKS,
		isAll: false,
		context: DEFAULT_CONTEXT,
		uses: getDefaultUses( view ),
		...remembered[ view ],
		view,
	};
	// Infinity is null once it's been kept as JSON.
	return { ...settings, uses: settings.uses ?? Infinity };
};
