export const getFamily = ( strongsNumber, strongsObjectWithFamilies ) => {
	if ( ! strongsObjectWithFamilies ) {
		return null;
	}

	if (
		strongsObjectWithFamilies[ strongsNumber ] &&
		strongsObjectWithFamilies[ strongsNumber ].family
	) {
		return strongsObjectWithFamilies[ strongsNumber ].family;
	} else {
		return strongsNumber;
	}
};

/**
 * @param {string} text
 * @return {boolean} Whether it's a Strong's number, such as G2889.
 */
export const isStrongs = ( text ) => /^[HG]\d+$/.test( text );

export function isValidWord( strongsNumber ) {
	return (
		strongsNumber !== 'added' &&
		strongsNumber !== 'divineName' &&
		strongsNumber !== 'G3588'
	);
}

const byStrongsNumber = ( a, b ) =>
	a[ 0 ].localeCompare( b[ 0 ] ) ||
	parseInt( a.substring( 1 ), 10 ) - parseInt( b.substring( 1 ), 10 );

/**
 * The words a word is linked to under one key of strongsObjectWithFamilies
 * ('compare', 'akin' or 'related'), in both directions: the links stored on
 * the word, then the words whose own links name it, sorted by number.
 *
 * @param {string} strongsNumber             The word.
 * @param {Object} strongsObjectWithFamilies The roots and links data.
 * @param {string} key                       Which links to follow.
 * @return {string[]} Strong's numbers, without the word itself.
 */
export function getLinkedWords(
	strongsNumber,
	strongsObjectWithFamilies,
	key
) {
	if ( ! strongsObjectWithFamilies ) {
		return [];
	}
	const stored = strongsObjectWithFamilies[ strongsNumber ]?.[ key ] || [];
	const pointingBack = Object.keys( strongsObjectWithFamilies )
		.filter( ( other ) =>
			strongsObjectWithFamilies[ other ][ key ]?.includes( strongsNumber )
		)
		.sort( byStrongsNumber );
	return [ ...new Set( [ ...stored, ...pointingBack ] ) ].filter(
		( linked ) => linked !== strongsNumber
	);
}
