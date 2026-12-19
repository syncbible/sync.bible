import { writeMapPage } from './map-address.js';
import { getVerseId } from './verse-map.js';

// Apart from the rest of the map (cross-reference-map.js), which needs the
// large table of verses, so that isn't part of the main script.

// The map of a verse's cross references, from the main app.
export const getMapAddress = ( reference, versions ) =>
	'map/' +
	writeMapPage( {
		opened: [ { id: getVerseId( reference ) } ],
		view: 'references',
		versions,
	} );
