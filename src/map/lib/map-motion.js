/**
 * Where something has to be in a drawing to look as if it hasn't moved, when
 * the drawing has been scrolled or zoomed.
 *
 * @param {Object} place      Where it was in the drawing: { x, y, scale }.
 * @param {number} place.x
 * @param {number} place.y
 * @param {number} place.scale
 * @param {Object} from       The view it was seen in: { x, y, scale }, where x
 *                            and y are the drawing's origin on screen and scale
 *                            is how many pixels there are to a unit.
 * @param {Object} to         The view it's seen in now.
 * @return {Object} { x, y, scale }.
 */
export const carryOver = ( { x, y, scale }, from, to ) => ( {
	x: ( x * from.scale + from.x - to.x ) / to.scale,
	y: ( y * from.scale + from.y - to.y ) / to.scale,
	scale: ( scale * from.scale ) / to.scale,
} );
