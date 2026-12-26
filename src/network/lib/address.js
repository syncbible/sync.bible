// What the page shows is kept in its address, so that links and Back work.
import { isStrongs } from '../../lib/word.js';

/**
 * @param {string} search Such as ?word=H738&around=1, or ?language=greek.
 * @return {Object} { language, word, isAround }: H or G, the chosen word or
 *                  null, and whether only the words around it are shown.
 */
export function readAddress( search ) {
	const params = new URLSearchParams( search );
	const strongs = ( params.get( 'word' ) || '' ).toUpperCase();
	const word = isStrongs( strongs ) ? strongs : null;
	return {
		language:
			word?.[ 0 ] || ( params.get( 'language' ) === 'greek' ? 'G' : 'H' ),
		word,
		isAround: !! word && params.get( 'around' ) === '1',
	};
}

export function writeAddress( { language, word, isAround } ) {
	const params = new URLSearchParams();
	if ( word ) {
		params.set( 'word', word );
	} else if ( language === 'G' ) {
		params.set( 'language', 'greek' );
	}
	if ( word && isAround ) {
		params.set( 'around', '1' );
	}
	return `?${ params }`;
}
