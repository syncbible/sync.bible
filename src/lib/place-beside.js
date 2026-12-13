// Where to put a word's details beside it, within the tree.

const clamp = ( value, min, max ) => Math.max( min, Math.min( value, max ) );

/**
 * @param {Object} dot            The word's dot on screen, as from
 *                                getBoundingClientRect.
 * @param {Object} area           The tree on screen.
 * @param {Object} sizes
 * @param {number} sizes.gap      Room between the word and its details.
 * @param {number} sizes.margin   Room around the edge of the tree.
 * @param {number} sizes.maxWidth The details' widest.
 * @param {number} sizes.minWidth How narrow they may get to fit.
 * @return {Object} { isRight, width }: to the right of the word if they fit
 *                  there or it has more room, and how wide to make them.
 */
export const chooseSide = (
	dot,
	area,
	{ gap, margin, maxWidth, minWidth }
) => {
	const roomRight = area.right - margin - dot.right - gap;
	const roomLeft = dot.left - gap - area.left - margin;
	const isRight = roomRight >= maxWidth || roomRight >= roomLeft;
	const room = isRight ? roomRight : roomLeft;
	return {
		isRight,
		width: Math.max( Math.min( room, maxWidth ), minWidth ),
	};
};

/**
 * @param {Object}  dot     The word's dot on screen.
 * @param {boolean} isRight Whether the details go to its right.
 * @param {Object}  size    { width, height } of the details.
 * @param {Object}  area    The tree on screen.
 * @param {Object}  sizes   { gap, margin }, as for chooseSide.
 * @return {Object} { left, top } of the details on screen, a little above
 *                  the word's centre, and pushed back within the tree.
 */
export const placeBeside = (
	dot,
	isRight,
	{ width, height },
	area,
	{ gap, margin }
) => ( {
	left: clamp(
		isRight ? dot.right + gap : dot.left - gap - width,
		area.left + margin,
		area.right - margin - width
	),
	top: clamp(
		dot.top + dot.height / 2 - gap,
		area.top + margin,
		area.bottom - margin - height
	),
} );
