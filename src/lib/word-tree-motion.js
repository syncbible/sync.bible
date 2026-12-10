/**
 * @param {number[]} view A view box: [ x, y, width, height ].
 * @return {number[]} The same size of view, centred on the starting word,
 *                    which layoutTree puts at 0, 0.
 */
export const centreOnStart = ( [ , , width, height ] ) => [
	-width / 2,
	-height / 2,
	width,
	height,
];

export const mixNumbers = ( from, to, amount ) =>
	from.map( ( number, index ) => number + ( to[ index ] - number ) * amount );

/**
 * Work out where each word of a new tree moves from.
 *
 * Every tree has its starting word at 0, 0. So that the new start doesn't jump
 * when the tree changes, the old tree (and the view of it) is shifted to put
 * that word at 0, 0 first. Words that weren't in the old tree move out from
 * the word they hang from.
 *
 * @param {Array} nodes The new tree, from layoutTree: the start first, and
 *                      each word after its parent.
 * @param {Map}   shown Where each word of the old tree is: id => { x, y }.
 * @return {Object} { offset, from }: how far to shift the old tree back, and
 *                  a Map of id => { x, y } for every word in the new one.
 */
export function planMove( nodes, shown ) {
	const offset = shown.get( nodes[ 0 ].id ) || { x: 0, y: 0 };
	const from = new Map();
	nodes.forEach( ( { id, parent } ) => {
		const old = shown.get( id );
		from.set(
			id,
			old
				? { x: old.x - offset.x, y: old.y - offset.y }
				: from.get( parent ) || { x: 0, y: 0 }
		);
	} );
	return { offset, from };
}
