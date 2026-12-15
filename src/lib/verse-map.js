const STRONGS = /^[HG]\d+$/;

/**
 * Work out the nodes to show for a verse: one for each different word, in the
 * order they first appear.
 *
 * Words are the same if they have the same Strong's number. Hebrew prefixes
 * are part of the word they're on. Some Hebrew words, such as בו (in him), are
 * only a prefix and an ending, with no number, so they're told apart by their
 * text.
 *
 * @param {Array=} verse The verse's words from original.json, each
 *                       [ text, lemma, morphology ].
 * @return {Array} { id, strongs, forms, count }, where strongs is null for a
 *                 word without a number, forms are the ways the word is
 *                 written in the verse, and count is how often it's there.
 */
export function getVerseNodes( verse = [] ) {
	const nodes = new Map();
	const add = ( id, strongs, form ) => {
		if ( ! nodes.has( id ) ) {
			nodes.set( id, { id, strongs, forms: [], count: 0 } );
		}
		const node = nodes.get( id );
		node.count++;
		if ( ! node.forms.includes( form ) ) {
			node.forms.push( form );
		}
	};

	verse.forEach( ( [ text, lemma = '' ] ) => {
		// Slashes divide a word from its prefixes and endings.
		const form = text.replaceAll( '/', '' );
		const numbers = lemma
			.split( '/' )
			.filter( ( part ) => STRONGS.test( part ) );
		if ( numbers.length ) {
			numbers.forEach( ( number ) => add( number, number, form ) );
		} else {
			add( form, null, form );
		}
	} );
	return [ ...nodes.values() ];
}
