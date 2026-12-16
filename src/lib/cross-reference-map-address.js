// Apart from the rest of the map (cross-reference-map.js), which needs the
// large table of verses, so that isn't part of the main script.

/**
 * @param {?Object} reference The verse, or null for none.
 * @param {Array}   versions  Those open in the app, to go back to.
 * @param {boolean} isAll     Whether to show every link in the Bible. The verse
 *                            is then the one to go back to.
 * @return {string} The query string of the map's address.
 */
export const getMapSearch = ( reference, versions, isAll = false ) => {
	const params = new URLSearchParams();
	if ( reference ) {
		const { book, chapter, verse } = reference;
		params.set( 'verse', [ book, chapter, verse ].join( '.' ) );
	}
	params.set( 'versions', versions.join( ',' ) );
	if ( isAll ) {
		params.set( 'all', '1' );
	}
	return '?' + params;
};

// The map's page for a verse, from the main app.
export const getMapAddress = ( reference, versions ) =>
	'crossreferences/' + getMapSearch( reference, versions );
