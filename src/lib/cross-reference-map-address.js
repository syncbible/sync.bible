// Apart from the rest of the map (cross-reference-map.js), which needs the
// large table of verses, so that isn't part of the main script.

/**
 * @param {Array}   references The verses to show, in the order they were added.
 * @param {Array}   versions   Those open in the app, to go back to.
 * @param {boolean} isAll      Whether to show every link in the Bible. The
 *                             verses are then the ones to go back to.
 * @param {Object}  wordsView  { words, isWords }: the Strong's numbers on the
 *                             map of words, and whether that's what's shown.
 * @return {string} The query string of the map's address.
 */
export const getMapSearch = (
	references,
	versions,
	isAll = false,
	{ words = [], isWords = false } = {}
) => {
	const params = new URLSearchParams();
	if ( references.length ) {
		params.set(
			'verse',
			references
				.map( ( { book, chapter, verse } ) =>
					[ book, chapter, verse ].join( '.' )
				)
				.join( ',' )
		);
	}
	if ( words.length ) {
		params.set( 'strongs', words.join( ',' ) );
	}
	params.set( 'versions', versions.join( ',' ) );
	if ( isAll ) {
		params.set( 'all', '1' );
	}
	if ( isWords ) {
		params.set( 'view', 'words' );
	}
	return '?' + params;
};

// The map's page for a verse, from the main app.
export const getMapAddress = ( reference, versions ) =>
	'crossreferences/' + getMapSearch( [ reference ], versions );
