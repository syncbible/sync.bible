// A Venn diagram of verses: a circle for each verse, with its words in it, and
// the words they share where the circles overlap.

// Internal
import { getVerseNodes } from './verse-map.js';

/**
 * @param {Object}   options
 * @param {Array}    options.references The verses.
 * @param {Function} options.getVerse   Gives a verse's words from original.json.
 * @param {Function} options.getNearby  Gives the verses near one, whose words
 *                                      count as its own: { reference }.
 * @param {Function} options.isRare     Whether a word, by its Strong's number,
 *                                      is rare enough to show.
 * @return {Object} { words, sets }: the Strong's number of every word, in the
 *                  order they first appear, and { positions } for each verse,
 *                  where its words are among them. Words with no number, which
 *                  can't be told to be the same, are left out.
 */
export function getVerseSets( {
	references,
	getVerse,
	getNearby = () => [],
	isRare = () => true,
} ) {
	const indexes = new Map();
	const sets = references.map( ( reference ) => {
		const positions = new Set();
		[
			reference,
			...getNearby( reference ).map( ( near ) => near.reference ),
		].forEach( ( item ) =>
			getVerseNodes( getVerse( item ) ).forEach( ( { strongs } ) => {
				if ( ! strongs || ! isRare( strongs ) ) {
					return;
				}
				if ( ! indexes.has( strongs ) ) {
					indexes.set( strongs, indexes.size );
				}
				positions.add( indexes.get( strongs ) );
			} )
		);
		return { positions: [ ...positions ].sort( ( a, b ) => a - b ) };
	} );
	return { words: [ ...indexes.keys() ], sets };
}
