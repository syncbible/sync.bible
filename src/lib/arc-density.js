// Draws more arcs than lines can show: counts how many cross each point, then
// shades the points by their counts.

// The share of points that are no stronger than the strongest shade, so that a
// few very busy ones don't leave the rest faint.
const BUSIEST = 0.995;
// Above 1, fades the less busy points, so that the busy ones stand out.
const CONTRAST = 1.6;

/**
 * Add one to each point of an arc, which is half an ellipse on the bottom row.
 *
 * @param {Float32Array} counts Each point's count, row by row. Changed.
 * @param {number}       width  Points in a row.
 * @param {number}       height Rows.
 * @param {number}       start  The column it starts at.
 * @param {number}       end    The column it ends at, no less than the start.
 * @param {number}       rise   How many rows it goes up.
 */
export const addArc = ( counts, width, height, start, end, rise ) => {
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
			counts[ row * width + ( ( middle - across + 0.5 ) | 0 ) ]++;
			counts[ row * width + ( ( middle + across + 0.5 ) | 0 ) ]++;
		}
		const nextCos = cos * turnCos - sin * turnSin;
		sin = sin * turnCos + cos * turnSin;
		cos = nextCos;
	}
};

/**
 * @param {Float32Array[]} groups Counts from addArc(), for each group of arcs.
 * @param {Array}          colors Each group's [ red, green, blue ].
 * @return {Uint8ClampedArray} Red, green, blue and alpha for each point.
 */
export const getShades = ( groups, colors ) => {
	const size = groups[ 0 ].length;
	const totals = new Uint32Array( size );
	let highest = 0;
	for ( let index = 0; index < size; index++ ) {
		let total = 0;
		for ( const counts of groups ) {
			total += counts[ index ];
		}
		totals[ index ] = total;
		highest = Math.max( highest, total );
	}

	// How many points have each total, to find the busiest without sorting.
	const tally = new Uint32Array( highest + 1 );
	totals.forEach( ( total ) => tally[ total ]++ );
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

	const pixels = new Uint8ClampedArray( size * 4 );
	for ( let index = 0; index < size; index++ ) {
		const total = totals[ index ];
		if ( ! total ) {
			continue;
		}
		let red = 0;
		let green = 0;
		let blue = 0;
		for ( let group = 0; group < groups.length; group++ ) {
			const count = groups[ group ][ index ];
			const color = colors[ group ];
			red += count * color[ 0 ];
			green += count * color[ 1 ];
			blue += count * color[ 2 ];
		}
		pixels[ index * 4 ] = red / total;
		pixels[ index * 4 + 1 ] = green / total;
		pixels[ index * 4 + 2 ] = blue / total;
		pixels[ index * 4 + 3 ] = alphas[ total ];
	}
	return pixels;
};
