// Apart from the rest of the map (cross-reference-map.js), which needs the
// large table of verses, so that isn't part of the main script.

// The map's page for a verse, from the main app. The versions are those open
// in the app, to go back to.
export const getMapAddress = ( { book, chapter, verse }, versions ) =>
	'crossreferences/?' +
	new URLSearchParams( {
		verse: [ book, chapter, verse ].join( '.' ),
		versions: versions.join( ',' ),
	} );
