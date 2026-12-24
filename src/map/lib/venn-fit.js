// Makes room in the Venn diagram: when some verses' area is too small for their
// dots, its circles grow and move until it isn't, or as near as can be.

// How many places around each circle to look at.
const SAMPLES = 240;
const ROUND = Array.from( { length: SAMPLES }, ( item, index ) => {
	const angle = ( 2 * Math.PI * ( index + 0.5 ) ) / SAMPLES;
	return { cos: Math.cos( angle ), sin: Math.sin( angle ) };
} );
// How many times to try from each start, asking for more room where there was
// too little, and how many steps to take each time.
const TRIES = 6;
const STEPS = 250;
// How much more room to ask for.
const MORE = 1.35;
// With more circles than this, there are too many areas to try.
const MOST_CIRCLES = 8;
// The most a circle's radius can grow, so one doesn't swallow the rest when
// there's no way to fit everything in.
const MOST_GROWTH = 2.5;
// How strongly areas are kept from being larger than their verses need, areas
// with no verses are closed, and circles return to their first size, against
// making room.
const EXCESS = 0.08;
const UNWANTED = 0.15;
const SHRINKING = 0.02;
// How many squares across to look for the best place for an area.
const SQUARES = 24;

// The size of each area and how it changes as the circles do, from walking
// around their edges: the area just inside an edge gains what the one just
// outside loses.
const walk = ( circles, onEdge ) =>
	circles.forEach( ( circle, index ) => {
		const length = ( 2 * Math.PI * circle.r ) / SAMPLES;
		ROUND.forEach( ( { cos, sin } ) => {
			const x = circle.x + circle.r * cos;
			const y = circle.y + circle.r * sin;
			let outer = 0;
			circles.forEach( ( other, place ) => {
				if (
					place !== index &&
					( x - other.x ) ** 2 + ( y - other.y ) ** 2 < other.r ** 2
				) {
					outer |= 1 << place;
				}
			} );
			onEdge( {
				index,
				outer,
				inner: outer | ( 1 << index ),
				cos,
				sin,
				length,
				// By Green's theorem.
				area: ( ( x * cos + y * sin ) * length ) / 2,
			} );
		} );
	} );

const getAreas = ( circles ) => {
	const areas = new Float64Array( 1 << circles.length );
	walk( circles, ( { inner, outer, area } ) => {
		areas[ inner ] += area;
		areas[ outer ] -= area;
	} );
	return areas;
};

// How far a point is on the wrong side of the edge it's furthest wrong of, or
// less than 0 if it's in the area. A shared area can be in other circles too.
const getMiss = ( x, y, circles, mask, isShared ) => {
	let most = -Infinity;
	for ( let index = 0; index < circles.length; index++ ) {
		const circle = circles[ index ];
		const isOwn = mask & ( 1 << index );
		if ( isOwn || ! isShared ) {
			const outside =
				Math.sqrt( ( x - circle.x ) ** 2 + ( y - circle.y ) ** 2 ) -
				circle.r;
			most = Math.max( most, isOwn ? outside : -outside );
		}
	}
	return most;
};

// The point that's furthest inside an area, or nearest to it if there's none.
const findPlace = ( circles, { mask, isShared }, last ) => {
	const own = circles.filter( ( circle, index ) => mask & ( 1 << index ) );
	const smallest = own.reduce( ( a, b ) => ( a.r < b.r ? a : b ) );
	let best = last && {
		...last,
		miss: getMiss( last.x, last.y, circles, mask, isShared ),
	};
	let step = ( 2 * smallest.r ) / SQUARES;
	if ( ! best ) {
		best = { miss: Infinity };
		for ( let row = 0; row <= SQUARES; row++ ) {
			for ( let column = 0; column <= SQUARES; column++ ) {
				const x = smallest.x - smallest.r + column * step;
				const y = smallest.y - smallest.r + row * step;
				const miss = getMiss( x, y, circles, mask, isShared );
				if ( miss < best.miss ) {
					best = { x, y, miss };
				}
			}
		}
	}
	for ( let look = 0; look < 6; look++ ) {
		let moved = false;
		for ( let way = 0; way < 8; way++ ) {
			const x = best.x + step * Math.cos( ( way * Math.PI ) / 4 );
			const y = best.y + step * Math.sin( ( way * Math.PI ) / 4 );
			const miss = getMiss( x, y, circles, mask, isShared );
			if ( miss < best.miss ) {
				best = { x, y, miss };
				moved = true;
			}
		}
		step = moved ? step : step / 2;
	}
	return best;
};

// Moves and grows the circles towards each area being as big as it needs.
const settle = ( start, radii, areas ) => {
	const circles = start.map( ( circle ) => ( { ...circle } ) );
	const wanted = new Map( areas.map( ( area ) => [ area.mask, area ] ) );
	const places = new Map();
	const pulls = new Float64Array( 1 << circles.length );
	for ( let step = 0; step < STEPS; step++ ) {
		const rate = 0.5 * ( 1 - ( 0.8 * step ) / STEPS );
		const sizes = getAreas( circles );
		sizes.forEach( ( size, mask ) => {
			const area = wanted.get( mask );
			if ( ! area ) {
				pulls[ mask ] = mask && size > 0 ? -UNWANTED : 0;
			} else if ( size < area.need ) {
				pulls[ mask ] = Math.min( 1, 1 - size / area.need );
			} else {
				pulls[ mask ] = -EXCESS * Math.min( 1, size / area.need - 1 );
			}
		} );
		const moves = circles.map( () => ( { x: 0, y: 0, r: 0 } ) );
		walk( circles, ( { index, inner, outer, cos, sin, length } ) => {
			const push =
				( ( pulls[ inner ] - pulls[ outer ] ) * length ) /
				( 2 * Math.PI );
			moves[ index ].r += push;
			moves[ index ].x += 2 * push * cos;
			moves[ index ].y += 2 * push * sin;
		} );
		// An area that's gone has no edge to push on, so its circles go to
		// where it would be, and the others leave.
		const counts = circles.map( () => 0 );
		const jumps = circles.map( () => ( { x: 0, y: 0, r: 0 } ) );
		areas.forEach( ( area ) => {
			const { mask, need, room, isShared } = area;
			if ( sizes[ mask ] >= need ) {
				return;
			}
			const place = findPlace(
				circles,
				area,
				step % 25 ? places.get( mask ) : null
			);
			places.set( mask, place );
			circles.forEach( ( circle, index ) => {
				const x = place.x - circle.x;
				const y = place.y - circle.y;
				const distance = Math.hypot( x, y ) || 1e-9;
				const isOwn = mask & ( 1 << index );
				if ( ! isOwn && isShared ) {
					return;
				}
				const error = isOwn
					? distance - circle.r + room
					: circle.r + room - distance;
				if ( error <= 0 ) {
					return;
				}
				const way = ( isOwn ? error : -error ) / distance;
				counts[ index ]++;
				jumps[ index ].x += x * way;
				jumps[ index ].y += y * way;
				jumps[ index ].r += ( isOwn ? error : -error ) / 2;
			} );
		} );
		// Many areas can pull on one circle, so not all of each, or they'd
		// throw it further each time.
		jumps.forEach( ( jump, index ) => {
			const share = 1 / ( 1 + counts[ index ] );
			moves[ index ].x += jump.x * share;
			moves[ index ].y += jump.y * share;
			moves[ index ].r += jump.r * share;
		} );
		circles.forEach( ( circle, index ) => {
			const move = moves[ index ];
			const least = radii[ index ];
			circle.x += move.x * rate;
			circle.y += move.y * rate;
			circle.r += ( move.r - ( circle.r - least ) * SHRINKING ) * rate;
			circle.r = Math.min(
				Math.max( circle.r, least ),
				least * MOST_GROWTH
			);
		} );
	}
	return circles;
};

// The different orders to put circles around a ring: those that aren't the
// same turned or flipped.
const getOrders = ( count ) => {
	const orders = [];
	const add = ( order, left ) => {
		if ( ! left.length ) {
			if ( count < 3 || order[ 1 ] < order[ count - 1 ] ) {
				orders.push( order );
			}
			return;
		}
		left.forEach( ( index ) =>
			add(
				[ ...order, index ],
				left.filter( ( other ) => other !== index )
			)
		);
	};
	add(
		[ 0 ],
		Array.from( { length: count - 1 }, ( x, i ) => i + 1 )
	);
	return orders;
};

/**
 * Circles with room for every verse's dot in its own area, if there's a way to
 * draw them, or for as many as can be found.
 *
 * @param {Array}    circles  Where they'd go otherwise: { x, y, r } for each,
 *                            with the least radius it can have.
 * @param {Array}    regions  As getRegions gives them.
 * @param {Object}   options
 * @param {number}   options.dotArea  How much room each dot takes.
 * @param {number}   options.edge     How far dots keep from a circle's edge.
 * @param {Function} options.getRooms Given circles, how many dots there's room for
 *                                    in each area, by its mask: the sum of
 *                                    1 << index for each circle it's in.
 * @return {Array} { x, y, r } for each.
 */
export function makeRoom( circles, regions, { dotArea, edge, getRooms } ) {
	const radii = circles.map( ( { r } ) => r );
	if ( circles.length > MOST_CIRCLES ) {
		return circles;
	}
	const masks = regions.map( ( { sets } ) =>
		sets.reduce( ( mask, index ) => mask | ( 1 << index ), 0 )
	);
	const counts = regions.map( ( { positions } ) => positions.length );
	const total = counts.reduce( ( sum, count ) => sum + count, 0 );
	// How many dots would be outside a circle they should be in, then how many
	// inside one they shouldn't, then how much the circles have grown.
	const judge = ( candidate ) => {
		const rooms = getRooms( candidate );
		const result = { circles: candidate, short: [], outside: 0, extra: 0 };
		// What's left after each area's own dots.
		const free = rooms.slice();
		masks.forEach( ( mask, index ) => {
			free[ mask ] = Math.max( 0, rooms[ mask ] - counts[ index ] );
		} );
		masks.forEach( ( mask, index ) => {
			let left = Math.max( 0, counts[ index ] - rooms[ mask ] );
			result.short.push( left );
			result.extra += left;
			// They can go where there are other circles as well as their own.
			for ( let other = 0; left && other < free.length; other++ ) {
				if ( ( other & mask ) === mask ) {
					const taken = Math.min( left, free[ other ] );
					free[ other ] -= taken;
					left -= taken;
				}
			}
			result.outside += left;
		} );
		result.growth = candidate.reduce(
			( sum, { r }, index ) => sum + r ** 2 - radii[ index ] ** 2,
			0
		);
		return result;
	};
	let best = judge( circles );
	if ( ! best.extra ) {
		return circles;
	}
	const isBetter = ( a, b ) =>
		a.outside - b.outside || a.extra - b.extra || a.growth - b.growth;
	const ring = Math.sqrt( total / Math.PI );
	const count = circles.length;
	const starts = [
		circles,
		// With more than this there are too many orders to try.
		...( count < 5 ? getOrders( count ) : [] ).map( ( order ) =>
			circles.map( ( { r }, index ) => {
				const angle = ( 2 * Math.PI * order.indexOf( index ) ) / count;
				return {
					x: ring * Math.cos( angle ),
					y: ring * Math.sin( angle ),
					r,
				};
			} )
		),
	];
	for ( const start of starts ) {
		// Big enough for the dots, and for those near the edge to keep off it.
		const areas = counts.map( ( length, index ) => {
			const room = edge + Math.sqrt( ( length * dotArea ) / Math.PI );
			return {
				mask: masks[ index ],
				need: Math.PI * room ** 2 * 1.3,
				room: Math.min( room, edge * 4 ),
				isShared: false,
			};
		} );
		let current = start;
		for ( let tried = 0; tried < TRIES; tried++ ) {
			current = settle( current, radii, areas );
			const result = judge( current );
			if ( isBetter( result, best ) < 0 ) {
				best = result;
			}
			if ( ! result.extra ) {
				break;
			}
			areas.forEach( ( area, index ) => {
				if ( result.short[ index ] ) {
					area.need *= MORE;
					area.room *= MORE;
					// There may be no way to draw it apart from the others.
					area.isShared = tried >= TRIES / 2;
				}
			} );
		}
	}
	return best.circles;
}
