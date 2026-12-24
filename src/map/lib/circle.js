// The cross reference map as a circle: the Bible goes clockwise around it from
// the top, and links are curves across it.
import { VERSE_COUNT } from './cross-reference-map.js';

// Between the end of the Bible and its start, in radians.
const GAP = 0.06;

/**
 * @param {number} place A place in the Bible, in verses from its start.
 * @return {number} How far around the circle it is from the top, in radians.
 */
export const getAngle = ( place ) =>
	GAP / 2 + ( place / VERSE_COUNT ) * ( Math.PI * 2 - GAP );

/**
 * @param {Object} circle  { x, y, radius }, where x and y are its centre.
 * @param {number} angle   From getAngle().
 * @param {number} outside How far outside the circle, or inside if negative.
 * @return {Object} { x, y }.
 */
export const getPoint = ( { x, y, radius }, angle, outside = 0 ) => ( {
	x: x + Math.sin( angle ) * ( radius + outside ),
	y: y - Math.cos( angle ) * ( radius + outside ),
} );

/**
 * The curve for a link. The further apart its verses are around the circle,
 * the nearer it goes to the centre.
 *
 * @param {Object} circle     { x, y, radius }.
 * @param {number} from       The position of the verse it starts at.
 * @param {number} to         The position of the verse it ends at.
 * @param {number} leastDepth The least it goes in from the edge, so that links
 *                            between close verses still stand out.
 * @return {Object} { start, control, end, middle }, each { x, y }. The control
 *                  is that of a quadratic curve, and the middle is on it.
 */
export const getCurve = ( circle, from, to, leastDepth ) => {
	const { radius } = circle;
	const first = getAngle( Math.min( from, to ) + 0.5 );
	const last = getAngle( Math.max( from, to ) + 0.5 );
	let half = ( last - first ) / 2;
	let between = ( first + last ) / 2;
	// The short way round is over the top.
	if ( half > Math.PI / 2 ) {
		half = Math.PI - half;
		between += Math.PI;
	}
	// Where it would be if it met the edge at right angles.
	const distance = Math.min(
		radius * Math.tan( Math.PI / 4 - half / 2 ),
		radius - leastDepth
	);
	return {
		start: getPoint( circle, getAngle( from + 0.5 ) ),
		end: getPoint( circle, getAngle( to + 0.5 ) ),
		middle: getPoint( circle, between, distance - radius ),
		// The middle is halfway from the control to the straight line between
		// the ends.
		control: getPoint(
			circle,
			between,
			2 * distance - radius * Math.cos( half ) - radius
		),
	};
};
