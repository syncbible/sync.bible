import bible from '../data/bible.js';

// A list in the main panel shows Strong's numbers, searches, or both. A search
// is written as one item with no spaces or slashes, so it can sit among the
// numbers in the list and in the address:
// search;word=living%20water;version=KJV
const PREFIX = 'search;';

// Left out of the item when a search doesn't change them.
const DEFAULTS = {
	word: '',
	lemma: '',
	morph: '',
	clusivity: 'exclusive',
	range: 'verse',
	strict: true,
	phrase: false,
};

const OPTIONS = {
	clusivity: [ 'exclusive', 'inclusive' ],
	range: [ 'word', 'verse', 'chapter' ],
	strict: [ 'true', 'false' ],
	phrase: [ 'true', 'false' ],
};

export const isSearchItem = ( item ) => item.startsWith( PREFIX );

/**
 * @param {Object} terms What to search for, as from the search form.
 * @return {string} The search as an item for a list.
 */
export const createSearchItem = ( terms ) => {
	const settings = {
		...terms,
		strict: !! terms.strict,
		phrase: !! terms.phrase,
	};
	return (
		PREFIX +
		[ ...Object.keys( DEFAULTS ), 'version' ]
			.filter(
				( key ) =>
					settings[ key ] !== undefined &&
					settings[ key ] !== DEFAULTS[ key ]
			)
			.map(
				( key ) => key + '=' + encodeURIComponent( settings[ key ] )
			)
			.join( ';' )
	);
};

/**
 * @param {string} item A search from a list or an address.
 * @return {Object|null} What to search for, or null if it can't be read.
 */
export const parseSearchItem = ( item ) => {
	const terms = { ...DEFAULTS };
	try {
		item.slice( PREFIX.length )
			.split( ';' )
			.forEach( ( setting ) => {
				const [ key, value = '' ] = setting.split( '=' );
				const decoded = decodeURIComponent( value );
				if ( OPTIONS[ key ] && ! OPTIONS[ key ].includes( decoded ) ) {
					return;
				}
				if ( key === 'strict' || key === 'phrase' ) {
					terms[ key ] = decoded === 'true';
				} else if ( key === 'version' || key in DEFAULTS ) {
					terms[ key ] = decoded;
				}
			} );
	} catch {
		// Not valid encoding, e.g. from a hand-edited address.
		return null;
	}

	const hasTerm = terms.word || terms.lemma || terms.morph;
	return hasTerm && bible.Data.supportedVersions[ terms.version ]
		? terms
		: null;
};

/**
 * @param {Object} terms What to search for.
 * @return {string} A name for the search, with a phrase in quotation marks to
 *                  tell it from a search for its words.
 */
export const getSearchLabel = ( { word, lemma, morph, phrase } ) =>
	[
		phrase && word ? `"${ word.replace( /["“”„«»]/g, '' ) }"` : word,
		lemma,
		morph,
	]
		.filter( Boolean )
		.join( ' ' );

/**
 * @param {string} item A Strong's number or a search.
 * @return {string} What to call it.
 */
export const getItemLabel = ( item ) => {
	const terms = isSearchItem( item ) && parseSearchItem( item );
	return terms ? getSearchLabel( terms ) : item;
};

/**
 * A search's results, in the form getWordListMatches takes.
 *
 * @param {string}                 item    The search.
 * @param {Object[]|string|undefined} results Its results, or text if there are none.
 * @return {Object[]} { word, reference } for each result.
 */
export const getSearchUses = ( item, results ) =>
	Array.isArray( results )
		? results.map( ( { reference } ) => ( { word: item, reference } ) )
		: [];
