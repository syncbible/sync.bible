import { writeMapPage } from './lib/map-address.js';
import { getVerseId } from './lib/verse-map.js';

// The only file of the map's that the main app uses. It's apart from the rest
// (such as lib/cross-reference-map.js), which needs the large table of verses, so
// that isn't part of the main script.

// The cross references of bookmarked verses, from the main app.
export const getMapAddress = ( references, versions ) =>
	'map/' +
	writeMapPage( {
		opened: references.map( ( reference ) => ( {
			id: getVerseId( reference ),
		} ) ),
		view: 'arcs',
		versions,
	} );

// Where a word is used, from its details in the main app.
export const getWordMapAddress = ( strongs ) =>
	'map/' +
	writeMapPage( {
		opened: [ { id: strongs } ],
		view: 'arcs',
	} );

// The map of every word in the words panel, from the panel in the main app, or
// from its Combined panel as a Venn diagram.
export const getWordsMapAddress = ( words, view ) =>
	'map/' +
	writeMapPage( { opened: words.map( ( id ) => ( { id } ) ), view } );

// The map of a verse and its words, from the verse in the main app.
export const getVerseMapAddress = ( reference ) =>
	'map/' + writeMapPage( { opened: [ { id: getVerseId( reference ) } ] } );
