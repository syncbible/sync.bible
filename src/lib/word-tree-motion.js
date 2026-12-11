/**
 * @param {Object}   word   Where the word is: { x, y }.
 * @param {number}   word.x
 * @param {number}   word.y
 * @param {number[]} view   A view box: [ x, y, width, height ].
 * @return {number[]} The same size of view, centred on the word.
 */
export const centreOn = ( { x, y }, [ , , width, height ] ) => [
	x - width / 2,
	y - height / 2,
	width,
	height,
];

/**
 * The view a family opens with: all of it, or if that would be too small to
 * read, as much as can be read around a word.
 *
 * @param {number[]} bounds      A view box that fits the whole family.
 * @param {Object}   word        Where the word is: { x, y }.
 * @param {Object}   size        The size on screen.
 * @param {number}   size.width
 * @param {number}   size.height
 * @param {number}   maxScale    The most of the drawing to fit in a pixel.
 * @return {number[]} A view box.
 */
export const openingView = ( bounds, word, { width, height }, maxScale ) => {
	const widest = width * maxScale;
	const tallest = height * maxScale;
	return bounds[ 2 ] <= widest && bounds[ 3 ] <= tallest
		? bounds
		: centreOn( word, [ 0, 0, widest, tallest ] );
};

export const mixNumbers = ( from, to, amount ) =>
	from.map( ( number, index ) => number + ( to[ index ] - number ) * amount );

/**
 * Work out where each word moves from when the words shown change. Words that
 * weren't shown grow out of the word they hang from, or stay where they are if
 * they don't hang from one.
 *
 * @param {Array} nodes The words to show, each after its parent.
 * @param {Map}   shown Where the words shown before are: id => { x, y }.
 * @return {Map} Where each word to show moves from: id => { x, y }.
 */
export function planMove( nodes, shown ) {
	const from = new Map();
	nodes.forEach( ( { id, parent, x, y } ) =>
		from.set( id, shown.get( id ) || from.get( parent ) || { x, y } )
	);
	return from;
}
