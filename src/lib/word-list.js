// The word to start from.
const FIRST = 'G26';

/**
 * @param {string} value What was typed.
 * @return {string|null} The Strong's number in it, such as G26.
 */
export const parseStrongs = ( value ) => {
	const match = value
		.trim()
		.toUpperCase()
		.match( /^([GH])0*(\d+)$/ );
	return match ? match[ 1 ] + match[ 2 ] : null;
};

/**
 * @param {string} search The query string of the page's address.
 * @return {Object} { words, current }: the words to show, and which one was
 *                  chosen last.
 */
export const readWords = ( search ) => {
	const params = new URLSearchParams( search );
	const words = [
		...new Set(
			( params.get( 'strongs' ) || '' )
				.split( ',' )
				.map( parseStrongs )
				.filter( Boolean )
		),
	];
	if ( ! words.length ) {
		words.push( FIRST );
	}
	const word = parseStrongs( params.get( 'word' ) || '' );
	return {
		words,
		current: words.includes( word ) ? word : words.at( -1 ),
	};
};

/**
 * @param {Object} list The words, as from readWords.
 * @return {string} The query string for them.
 */
export const writeWords = ( { words, current } ) =>
	`?strongs=${ words.join( ',' ) }` +
	( current === words.at( -1 ) ? '' : `&word=${ current }` );

export const addWord = ( { words }, word ) => ( {
	words: words.includes( word ) ? words : [ ...words, word ],
	current: word,
} );

export const removeWord = ( list, word ) => {
	const words = list.words.filter( ( other ) => other !== word );
	// There's always a word to show.
	if ( ! words.length ) {
		return list;
	}
	return {
		words,
		current: list.current === word ? words.at( -1 ) : list.current,
	};
};

// There's always a word to show, so the current one stays.
export const clearWords = ( { current } ) => ( {
	words: [ current ],
	current,
} );
