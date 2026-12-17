// Draws more arcs than lines can show: counts how many cross each point, then
// shades the points by their counts.
//
// A picture is a Float32Array with four numbers for each point, row by row: the
// total red, green and blue of the arcs that cross it, then how many there are.

// The share of points that are no stronger than the strongest shade, so that a
// few very busy ones don't leave the rest faint.
const BUSIEST = 0.995;
// Above 1, fades the less busy points, so that the busy ones stand out.
const CONTRAST = 1.6;

const addPoint = ( picture, point, color ) => {
	const index = point * 4;
	picture[ index ] += color[ 0 ];
	picture[ index + 1 ] += color[ 1 ];
	picture[ index + 2 ] += color[ 2 ];
	picture[ index + 3 ]++;
};

/**
 * Add an arc, which is half an ellipse on the bottom row.
 *
 * @param {Float32Array} picture Changed.
 * @param {number}       width  Points in a row.
 * @param {number}       height Rows.
 * @param {number}       start  The column it starts at.
 * @param {number}       end    The column it ends at, no less than the start.
 * @param {number}       rise   How many rows it goes up.
 * @param {Array} color [ red, green, blue ].
 */
export const addArc = ( picture, width, height, start, end, rise, color ) => {
	const bottom = height - 1;
	const radius = ( end - start ) / 2;
	const middle = ( start + end ) / 2;
	// Enough that each step is no more than a point along or up.
	const steps = Math.max(
		1,
		Math.ceil( ( Math.max( radius, rise ) * Math.PI ) / 2 )
	);
	// Turn a little at each step, which is quicker than finding each angle.
	const turnCos = Math.cos( Math.PI / 2 / steps );
	const turnSin = Math.sin( Math.PI / 2 / steps );
	let cos = 1;
	let sin = 0;
	for ( let step = 0; step <= steps; step++ ) {
		// Adding a half and dropping the fraction is quicker than rounding.
		const row = bottom - ( ( rise * sin + 0.5 ) | 0 );
		if ( row >= 0 ) {
			const across = radius * cos;
			addPoint(
				picture,
				row * width + ( ( middle - across + 0.5 ) | 0 ),
				color
			);
			addPoint(
				picture,
				row * width + ( ( middle + across + 0.5 ) | 0 ),
				color
			);
		}
		const nextCos = cos * turnCos - sin * turnSin;
		sin = sin * turnCos + cos * turnSin;
		cos = nextCos;
	}
};

/**
 * Add a quadratic curve.
 *
 * @param {Float32Array} picture Changed.
 * @param {number}       width   Points in a row.
 * @param {number}       height  Rows.
 * @param {Object}       start   { x, y }, where y is down from the top.
 * @param {Object}       control The point it bends towards.
 * @param {Object}       end     Where it ends.
 * @param {Array} color [ red, green, blue ].
 */
export const addCurve = (
	picture,
	width,
	height,
	start,
	control,
	end,
	color
) => {
	// Enough that each step is no more than a point along or down.
	const steps = Math.max(
		1,
		Math.ceil(
			2 *
				Math.max(
					Math.abs( control.x - start.x ),
					Math.abs( control.y - start.y ),
					Math.abs( end.x - control.x ),
					Math.abs( end.y - control.y )
				)
		)
	);
	const bendX = start.x - 2 * control.x + end.x;
	const bendY = start.y - 2 * control.y + end.y;
	const slopeX = 2 * ( control.x - start.x );
	const slopeY = 2 * ( control.y - start.y );
	let previous = -1;
	for ( let step = 0; step <= steps; step++ ) {
		const share = step / steps;
		const x = Math.floor(
			( bendX * share + slopeX ) * share + start.x + 0.5
		);
		const y = Math.floor(
			( bendY * share + slopeY ) * share + start.y + 0.5
		);
		const index = y * width + x;
		// Steps are closer together in some parts than others.
		if (
			index !== previous &&
			x >= 0 &&
			x < width &&
			y >= 0 &&
			y < height
		) {
			addPoint( picture, index, color );
		}
		previous = index;
	}
};

/**
 * @param {Float32Array} picture The arcs.
 * @return {Uint8ClampedArray} Red, green, blue and alpha for each point.
 */
export const getShades = ( picture ) => {
	const size = picture.length / 4;
	let highest = 0;
	for ( let index = 3; index < picture.length; index += 4 ) {
		highest = Math.max( highest, picture[ index ] );
	}

	// How many points have each total, to find the busiest without sorting.
	const tally = new Uint32Array( highest + 1 );
	for ( let index = 3; index < picture.length; index += 4 ) {
		tally[ picture[ index ] ]++;
	}
	let busier = ( size - tally[ 0 ] ) * ( 1 - BUSIEST );
	let most = highest;
	while ( most > 1 && busier >= tally[ most ] ) {
		busier -= tally[ most ];
		most--;
	}
	// By logarithm, as some points have thousands of times more.
	const alphas = Uint8ClampedArray.from(
		tally,
		( _, total ) =>
			255 * ( Math.log1p( total ) / Math.log1p( most ) ) ** CONTRAST
	);

	const pixels = new Uint8ClampedArray( picture.length );
	for ( let index = 0; index < picture.length; index += 4 ) {
		const total = picture[ index + 3 ];
		if ( total ) {
			pixels[ index ] = picture[ index ] / total;
			pixels[ index + 1 ] = picture[ index + 1 ] / total;
			pixels[ index + 2 ] = picture[ index + 2 ] / total;
			pixels[ index + 3 ] = alphas[ total ];
		}
	}
	return pixels;
};
