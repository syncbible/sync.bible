// An Euler diagram of the open words: a circle for each word's verses, as big
// as how many verses it has, placed so circles share about as much area as
// their sets share verses, with a dot for each verse in the area of the sets
// it's in. A passage's dots are together, apart from other passages'. Circles
// are bigger than that when their verses wouldn't fit otherwise.
import memoize from 'lodash/memoize.js';

import { makeRoom } from './venn-fit.js';

// How many steps to move the circles towards where they should be.
const STEPS = 3000;
// The space between dots, where a verse has an area of 1.
export const DOT_SPACE = 0.6;
// How far a passage's patch reaches past its dots, against the space between
// them: less than half, so it doesn't touch the next passage's.
export const PATCH_SHARE = 0.4;
// Dots keep this far from a circle's edge, so it's clear which side they're
// on.
const EDGE = DOT_SPACE * 0.3;
// How far to look around where circles meet for room the grid missed.
const CLOSER_REACH = DOT_SPACE * 4;

// A number from 0 to 1 that seems random but is the same each time for the
// same point, for scattering dots.
const getScatter = ( { x, y } ) => {
	const value = Math.sin( x * 12.9898 + y * 78.233 ) * 43758.5453;
	return value - Math.floor( value );
};

// Several times quicker than Math.hypot, as it's called so often.
const getDistance = ( a, b ) =>
	Math.sqrt( ( a.x - b.x ) ** 2 + ( a.y - b.y ) ** 2 );
// How much more it counts for circles to meet than for pairs to overlap by
// the right amount.
const MEETING_WEIGHT = 3;

// The point nearest to being in all of some circles: the one that's least far
// outside the circle it's furthest outside.
const getMeeting = ( circles ) => {
	const point = {
		x: circles.reduce( ( sum, { x } ) => sum + x, 0 ) / circles.length,
		y: circles.reduce( ( sum, { y } ) => sum + y, 0 ) / circles.length,
	};
	for ( let step = 0; step < 30; step++ ) {
		let worst = null;
		let most = -Infinity;
		circles.forEach( ( circle ) => {
			const outside = getDistance( point, circle ) - circle.r;
			if ( outside > most ) {
				most = outside;
				worst = circle;
			}
		} );
		const distance = getDistance( point, worst ) || 1e-9;
		// Halfway into the one it's furthest outside, a little less each time.
		const move = ( Math.max( most, 0 ) + 0.01 ) / ( 2 + step / 10 );
		point.x +=
			( ( worst.x - point.x ) / distance ) * Math.min( move, distance );
		point.y +=
			( ( worst.y - point.y ) / distance ) * Math.min( move, distance );
	}
	return point;
};
const toAlone = ( positions ) =>
	positions.map( ( position ) => ( { start: position, end: position + 1 } ) );
const toUnique = ( positions ) =>
	[ ...new Set( positions ) ].sort( ( a, b ) => a - b );

/**
 * The area two circles share.
 *
 * @param {number} r1       One's radius.
 * @param {number} r2       The other's radius.
 * @param {number} distance Between their centres.
 * @return {number} The area.
 */
export function getOverlapArea( r1, r2, distance ) {
	if ( distance >= r1 + r2 ) {
		return 0;
	}
	if ( distance <= Math.abs( r1 - r2 ) ) {
		return Math.PI * Math.min( r1, r2 ) ** 2;
	}
	const d = distance;
	return (
		r1 ** 2 * Math.acos( ( d ** 2 + r1 ** 2 - r2 ** 2 ) / ( 2 * d * r1 ) ) +
		r2 ** 2 * Math.acos( ( d ** 2 + r2 ** 2 - r1 ** 2 ) / ( 2 * d * r2 ) ) -
		Math.sqrt(
			( -d + r1 + r2 ) *
				( d + r1 - r2 ) *
				( d - r1 + r2 ) *
				( d + r1 + r2 )
		) /
			2
	);
}

/**
 * How far apart two circles' centres are for them to share an area.
 *
 * @param {number} r1   One's radius.
 * @param {number} r2   The other's radius.
 * @param {number} area The area to share.
 * @return {number} The distance.
 */
export function getDistanceForOverlap( r1, r2, area ) {
	if ( area <= 0 ) {
		return r1 + r2;
	}
	if ( area >= Math.PI * Math.min( r1, r2 ) ** 2 ) {
		return Math.abs( r1 - r2 );
	}
	// The area shrinks as they move apart.
	let near = Math.abs( r1 - r2 );
	let far = r1 + r2;
	for ( let step = 0; step < 60; step++ ) {
		const middle = ( near + far ) / 2;
		if ( getOverlapArea( r1, r2, middle ) > area ) {
			near = middle;
		} else {
			far = middle;
		}
	}
	return ( near + far ) / 2;
}

/**
 * Each open word's set of verses: the verses it's in.
 *
 * @param {Array} words The open words' Strong's numbers.
 * @param {Array} lines From the open words to their verses, as getWordLines
 *                      gives them: { strongs, position }.
 * @return {Array} { id, positions } for each word, in the same order.
 */
export const getVennSets = ( words, lines ) =>
	words.map( ( strongs ) => ( {
		id: strongs,
		positions: toUnique(
			lines
				.filter( ( line ) => line.strongs === strongs )
				.map( ( line ) => line.position )
		),
	} ) );

/**
 * The areas of the diagram that have verses in them.
 *
 * @param {Array} sets { positions } for each.
 * @return {Array} { sets, positions } for each area, where sets are the indexes
 *                 of the sets its verses are in, and only those.
 */
export function getRegions( sets ) {
	const inSets = new Map();
	sets.forEach( ( { positions }, index ) =>
		positions.forEach( ( position ) => {
			if ( ! inSets.has( position ) ) {
				inSets.set( position, [] );
			}
			inSets.get( position ).push( index );
		} )
	);
	const regions = new Map();
	[ ...inSets.keys() ]
		.sort( ( a, b ) => a - b )
		.forEach( ( position ) => {
			const key = inSets.get( position ).join( ',' );
			if ( ! regions.has( key ) ) {
				regions.set( key, {
					sets: inSets.get( position ),
					positions: [],
				} );
			}
			regions.get( key ).positions.push( position );
		} );
	const compare = ( a, b ) => {
		for ( let index = 0; index < Math.min( a.length, b.length ); index++ ) {
			if ( a[ index ] !== b[ index ] ) {
				return a[ index ] - b[ index ];
			}
		}
		return a.length - b.length;
	};
	return [ ...regions.values() ].sort( ( a, b ) =>
		compare( a.sets, b.sets )
	);
}

// Goes over a grid of triangles to put dots on, with the circles each point is
// in, and whether it's too near an edge. Total is how many dots there are.
const walkGrid = ( circles, total, onPoint ) => {
	// Room around the circles for dots that don't fit.
	const pad = Math.sqrt( total ) * DOT_SPACE + DOT_SPACE;
	const left = Math.min( ...circles.map( ( { x, r } ) => x - r ) ) - pad;
	const right = Math.max( ...circles.map( ( { x, r } ) => x + r ) ) + pad;
	const top = Math.min( ...circles.map( ( { y, r } ) => y - r ) ) - pad;
	const bottom = Math.max( ...circles.map( ( { y, r } ) => y + r ) ) + pad;
	const rowSpace = ( DOT_SPACE * Math.sqrt( 3 ) ) / 2;
	const inside = [];
	for ( let row = 0, y = top; y <= bottom; row++, y += rowSpace ) {
		for (
			let column = 0, x = left + ( row % 2 ? DOT_SPACE / 2 : 0 );
			x <= right;
			column++, x += DOT_SPACE
		) {
			inside.length = 0;
			let isNearEdge = false;
			for ( let index = 0; index < circles.length; index++ ) {
				const { x: middleX, y: middleY, r } = circles[ index ];
				const distance = ( x - middleX ) ** 2 + ( y - middleY ) ** 2;
				if ( distance < Math.max( r - EDGE, 0 ) ** 2 ) {
					inside.push( index );
				} else if ( distance <= ( r + EDGE ) ** 2 ) {
					isNearEdge = true;
				}
			}
			onPoint( x, y, row, column, inside, isNearEdge );
		}
	}
};

/**
 * Where each set's circle goes, with the middle of them all at 0, 0. Its area
 * is how many verses it has, or more if they need it to all fit.
 *
 * @param {Array} sets { positions } for each.
 * @return {Array} { x, y, r } for each, in the same order.
 */
export function placeCircles( sets ) {
	const sizes = sets.map( ( { positions } ) => positions.length );
	const radii = sizes.map( ( size ) => Math.sqrt( size / Math.PI ) );
	const members = sets.map( ( { positions } ) => new Set( positions ) );
	// How far apart each pair should be, and whether nearer or further is
	// also right: sets with nothing in common can be further apart, and one
	// inside another can be nearer.
	const pairs = [];
	sets.forEach( ( set, i ) => {
		for ( let j = i + 1; j < sets.length; j++ ) {
			const shared = sets[ j ].positions.filter( ( position ) =>
				members[ i ].has( position )
			).length;
			pairs.push( {
				i,
				j,
				target: getDistanceForOverlap( radii[ i ], radii[ j ], shared ),
				isApart: shared === 0,
				isInside:
					shared > 0 && shared >= Math.min( sizes[ i ], sizes[ j ] ),
			} );
		}
	} );
	const spread =
		pairs.reduce( ( sum, { target } ) => sum + target, 0 ) /
		Math.max( pairs.length, 1 );
	// Around a ring to start.
	const points = sets.map( ( set, index ) => ( {
		x:
			sets.length > 1
				? spread * Math.cos( ( 2 * Math.PI * index ) / sets.length )
				: 0,
		y:
			sets.length > 1
				? spread * Math.sin( ( 2 * Math.PI * index ) / sets.length )
				: 0,
	} ) );
	// The areas of three or more sets with verses in them, and how far into
	// each circle they need to reach for room for their dots.
	const meetings = getRegions( sets )
		.filter( ( region ) => region.sets.length > 2 )
		.map( ( region ) => ( {
			sets: region.sets,
			room: Math.min(
				EDGE + DOT_SPACE * Math.sqrt( region.positions.length ) * 0.6,
				Math.min( ...region.sets.map( ( index ) => radii[ index ] ) ) *
					0.9
			),
		} ) );
	const rate = 0.2 / Math.max( sets.length - 1, 1 );
	for ( let step = 0; step < STEPS && pairs.length; step++ ) {
		const moves = points.map( () => ( { x: 0, y: 0 } ) );
		pairs.forEach( ( { i, j, target, isApart, isInside } ) => {
			const distance = getDistance( points[ i ], points[ j ] ) || 1e-9;
			const error = distance - target;
			if ( ( isApart && error > 0 ) || ( isInside && error < 0 ) ) {
				return;
			}
			const x = ( ( points[ i ].x - points[ j ].x ) / distance ) * error;
			const y = ( ( points[ i ].y - points[ j ].y ) / distance ) * error;
			moves[ i ].x -= x;
			moves[ i ].y -= y;
			moves[ j ].x += x;
			moves[ j ].y += y;
		} );
		// Matching pairs isn't enough for three or more sets that share
		// verses: their circles must also all meet, with room for the dots.
		// This counts for more, as a verse drawn outside one of its sets is
		// wrong, where an overlap a little off is only rough.
		meetings.forEach( ( { sets: inSets, room } ) => {
			const centre = getMeeting(
				inSets.map( ( index ) => ( {
					...points[ index ],
					r: radii[ index ],
				} ) )
			);
			inSets.forEach( ( index ) => {
				const distance = getDistance( centre, points[ index ] ) || 1e-9;
				const error = distance - Math.max( radii[ index ] - room, 0 );
				if ( error <= 0 ) {
					return;
				}
				moves[ index ].x +=
					( ( centre.x - points[ index ].x ) / distance ) *
					error *
					MEETING_WEIGHT;
				moves[ index ].y +=
					( ( centre.y - points[ index ].y ) / distance ) *
					error *
					MEETING_WEIGHT;
			} );
		} );
		points.forEach( ( point, index ) => {
			point.x += moves[ index ].x * rate;
			point.y += moves[ index ].y * rate;
		} );
	}
	const regions = getRegions( sets );
	const total = regions.reduce(
		( sum, { positions } ) => sum + positions.length,
		0
	);
	const circles = makeRoom(
		points.map( ( point, index ) => ( { ...point, r: radii[ index ] } ) ),
		regions,
		{
			dotArea: ( DOT_SPACE ** 2 * Math.sqrt( 3 ) ) / 2,
			edge: EDGE,
			getRooms: ( candidate ) => {
				const rooms = new Array( 1 << sets.length ).fill( 0 );
				walkGrid(
					candidate,
					total,
					( x, y, row, column, inside, isNearEdge ) => {
						if ( ! isNearEdge ) {
							let mask = 0;
							inside.forEach(
								( index ) => ( mask |= 1 << index )
							);
							rooms[ mask ]++;
						}
					}
				);
				return rooms;
			},
		}
	);
	const left = Math.min( ...circles.map( ( { x, r } ) => x - r ) );
	const right = Math.max( ...circles.map( ( { x, r } ) => x + r ) );
	const top = Math.min( ...circles.map( ( { y, r } ) => y - r ) );
	const bottom = Math.max( ...circles.map( ( { y, r } ) => y + r ) );
	// Adding 0 makes -0 into 0.
	return circles.map( ( { x, y, r } ) => ( {
		x: x - ( left + right ) / 2 + 0,
		y: y - ( top + bottom ) / 2 + 0,
		r,
	} ) );
}

/**
 * Where each verse's dot goes: in its area, or as near to it as can be if the
 * circles leave it too little room. Each passage's dots are next to each other,
 * and kept apart from other passages' while there's room. The passages are
 * spread out over the area.
 *
 * @param {Array}    circles { x, y, r } for each set, as placeCircles gives
 *                           them.
 * @param {Array}    regions As getRegions gives them.
 * @param {Function} getRuns Gives the passages among an area's verses, in
 *                           order: { start, end }, where end is after the
 *                           last. Each verse is a passage of its own if not
 *                           given.
 * @return {Map} { x, y } by verse position.
 */
export function placeDots( circles, regions, getRuns = toAlone ) {
	const total = regions.reduce(
		( sum, { positions } ) => sum + positions.length,
		0
	);
	// With each point's area, or none if it's near an edge.
	const points = [];
	const grid = new Map();
	walkGrid( circles, total, ( x, y, row, column, inside, isNearEdge ) => {
		const point = {
			x,
			y,
			row,
			column,
			key: isNearEdge ? null : inside.join( ',' ),
		};
		points.push( point );
		grid.set( `${ row },${ column }`, point );
	} );
	// The six points around one. Odd rows are half a space to the right.
	const getNeighbours = ( { row, column } ) => {
		const shift = row % 2 ? 0 : -1;
		return [
			[ row, column - 1 ],
			[ row, column + 1 ],
			[ row - 1, column + shift ],
			[ row - 1, column + shift + 1 ],
			[ row + 1, column + shift ],
			[ row + 1, column + shift + 1 ],
		]
			.map( ( [ r, c ] ) => grid.get( `${ r },${ c }` ) )
			.filter( Boolean );
	};
	const byKey = new Map();
	points.forEach( ( point ) => {
		if ( ! byKey.has( point.key ) ) {
			byKey.set( point.key, [] );
		}
		byKey.get( point.key ).push( point );
	} );

	const dots = new Map();
	const used = new Set();
	// Looks closer around where a verse's circles meet for a place in its area
	// away from the other dots, and puts it there if there is one.
	const takeCloser = ( position, sets ) => {
		const own = sets.map( ( index ) => circles[ index ] );
		const others = circles.filter(
			( circle, index ) => ! sets.includes( index )
		);
		const meeting = getMeeting( own );
		const reach = Math.min( ...own.map( ( { r } ) => r ), CLOSER_REACH );
		// Only the dots near enough to be in the way.
		const near = [ ...dots.values() ].filter(
			( dot ) => getDistance( dot, meeting ) <= reach + DOT_SPACE
		);
		const isInArea = ( point ) =>
			own.every(
				( circle ) => getDistance( point, circle ) < circle.r - EDGE / 3
			) &&
			others.every(
				( circle ) => getDistance( point, circle ) > circle.r + EDGE / 3
			);
		const isClear = ( point ) =>
			near.every(
				( dot ) => getDistance( point, dot ) >= DOT_SPACE * 0.7
			);
		const step = DOT_SPACE / 6;
		let best = null;
		for ( let x = meeting.x - reach; x <= meeting.x + reach; x += step ) {
			for (
				let y = meeting.y - reach;
				y <= meeting.y + reach;
				y += step
			) {
				const point = { x, y };
				if (
					( ! best ||
						getDistance( point, meeting ) <
							getDistance( best, meeting ) ) &&
					isInArea( point ) &&
					isClear( point )
				) {
					best = point;
				}
			}
		}
		if ( best ) {
			dots.set( position, best );
		}
		return !! best;
	};
	const take = ( position, point ) => {
		dots.set( position, { x: point.x, y: point.y } );
		used.add( point );
	};
	// Which passage has each point, to keep the others' dots off the points
	// next to it.
	const owners = new Map();
	const isBesideOther = ( point, owner ) =>
		getNeighbours( point ).some(
			( other ) => owners.has( other ) && owners.get( other ) !== owner
		);
	// In its own area first: each passage grows from a seed scattered over the
	// area, the same way each time, rather than in rows, which make stripes.
	const short = [];
	regions.forEach( ( { sets, positions } ) => {
		const own = byKey.get( sets.join( ',' ) ) || [];
		const isOwn = new Set( own );
		const seeds = own
			.map( ( point ) => ( { point, order: getScatter( point ) } ) )
			.sort( ( a, b ) => a.order - b.order )
			.map( ( { point } ) => point );
		const isFree = ( point ) => isOwn.has( point ) && ! used.has( point );
		let next = 0;
		const left = [];
		getRuns( positions ).forEach( ( run ) => {
			const owner = `${ sets } ${ run.start }`;
			const isRoom = ( point ) =>
				isFree( point ) && ! isBesideOther( point, owner );
			while ( next < seeds.length && ! isRoom( seeds[ next ] ) ) {
				next++;
			}
			// Where it starts: apart from other passages if there's room, or
			// else on any free point.
			const seed = seeds[ next ] || seeds.find( isFree );
			// The free points around those taken, nearest the seed first.
			const around = new Set( seed ? [ seed ] : [] );
			for ( let position = run.start; position < run.end; position++ ) {
				const getNearest = ( isAllowed ) => {
					let nearest;
					let least = Infinity;
					around.forEach( ( point ) => {
						const distance = getDistance( point, seed );
						if ( distance < least && isAllowed( point ) ) {
							least = distance;
							nearest = point;
						}
					} );
					return nearest;
				};
				// Next to its own dots, and apart from others' if it can be.
				const point = getNearest( isRoom ) || getNearest( isFree );
				if ( ! point ) {
					left.push( position );
					continue;
				}
				take( position, point );
				owners.set( point, owner );
				around.delete( point );
				getNeighbours( point ).forEach( ( other ) =>
					around.add( other )
				);
			}
		} );
		// Those with no room apart from other passages, anywhere in the area.
		const free = seeds.filter( isFree );
		const count = Math.min( free.length, left.length );
		for ( let index = 0; index < count; index++ ) {
			take( left[ index ], free[ index ] );
		}
		if ( count < left.length ) {
			short.push( {
				sets,
				positions: left.slice( count ),
				// Near its own area if it has one, or else between its
				// circles.
				centre: own.length
					? {
							x:
								own.reduce( ( sum, { x } ) => sum + x, 0 ) /
								own.length,
							y:
								own.reduce( ( sum, { y } ) => sum + y, 0 ) /
								own.length,
					  }
					: {
							x:
								sets.reduce(
									( sum, index ) => sum + circles[ index ].x,
									0
								) / sets.length,
							y:
								sets.reduce(
									( sum, index ) => sum + circles[ index ].y,
									0
								) / sets.length,
					  },
			} );
		}
	} );
	// All the points by the circles they're in, even if they're near an edge.
	const getAreas = memoize( () => {
		const areas = new Map();
		points.forEach( ( point ) => {
			const inside = circles.flatMap( ( circle, index ) =>
				getDistance( point, circle ) < circle.r ? index : []
			);
			const key = inside.join( ',' );
			if ( ! areas.has( key ) ) {
				areas.set( key, { inside, points: [] } );
			}
			areas.get( key ).points.push( point );
		} );
		return areas;
	} );
	// Then those that didn't fit: in their area if a closer look finds room
	// the grid missed, or else in their own circles, or on the nearest points
	// left.
	short.forEach( ( { sets, positions: all, centre } ) => {
		const positions = all.filter(
			( position ) => ! takeCloser( position, sets )
		);
		if ( ! positions.length ) {
			return;
		}
		// How wrong a point is: outside its own circles is worse than inside
		// others as well.
		const getCost = ( inside ) => {
			const own = inside.filter( ( index ) => sets.includes( index ) );
			return (
				( sets.length - own.length ) * circles.length +
				inside.length -
				own.length
			);
		};
		const byCost = [];
		getAreas().forEach( ( { inside, points: inArea } ) => {
			const cost = getCost( inside );
			byCost[ cost ] = [ ...( byCost[ cost ] || [] ), inArea ];
		} );
		// Only as many as there are verses, the least wrong first.
		const nearest = [];
		for (
			let cost = 0;
			cost < byCost.length && nearest.length < positions.length;
			cost++
		) {
			nearest.push(
				...( byCost[ cost ] || [] )
					.flat()
					.filter( ( point ) => ! used.has( point ) )
					.map( ( point ) => ( {
						point,
						distance: getDistance( point, centre ),
					} ) )
					.sort( ( a, b ) => a.distance - b.distance )
					.slice( 0, positions.length )
					.map( ( { point } ) => point )
			);
		}
		positions.forEach( ( position, index ) =>
			take( position, nearest[ index ] )
		);
	} );
	return dots;
}

/**
 * Where to name each passage: above its highest dot, in the middle.
 *
 * @param {Map}      dots    As placeDots gives them.
 * @param {Array}    regions As getRegions gives them.
 * @param {Function} getRuns As placeDots takes it.
 * @return {Array} { start, end, x, y } for each passage, area by area.
 */
export const groupDots = ( dots, regions, getRuns = toAlone ) =>
	regions.flatMap( ( { positions } ) =>
		getRuns( positions ).map( ( { start, end } ) => {
			const points = [];
			for ( let position = start; position < end; position++ ) {
				points.push( dots.get( position ) );
			}
			return {
				start,
				end,
				x:
					points.reduce( ( sum, { x } ) => sum + x, 0 ) /
					points.length,
				y: Math.min( ...points.map( ( { y } ) => y ) ),
			};
		} )
	);

/**
 * Which of a passage's dots are next to each other, to join them.
 *
 * @param {Map}    dots          As placeDots gives them.
 * @param {Object} passage
 * @param {number} passage.start Its first verse.
 * @param {number} passage.end   After its last verse.
 * @return {Array} Pairs of verse positions.
 */
export function getJoins( dots, { start, end } ) {
	const joins = [];
	for ( let position = start; position < end; position++ ) {
		for ( let other = position + 1; other < end; other++ ) {
			// A little over, for rounding.
			if (
				getDistance( dots.get( position ), dots.get( other ) ) <
				DOT_SPACE * 1.01
			) {
				joins.push( [ position, other ] );
			}
		}
	}
	return joins;
}

// The Venn view can also be a grid, so the names of the passages can be read.

/**
 * Puts ways that words meet in order. If every way was there, each would change
 * from the one before by one word, so each word's ways are together: all of the
 * first word's, the second's in no more than two runs, and so on.
 *
 * @param {Array} a The words in one, in order.
 * @param {Array} b The words in the other.
 * @return {number} Less than 0 if a is first.
 */
const compareWays = ( a, b ) => {
	const place = a.findIndex( ( word, index ) => word !== b[ index ] );
	// The first word that only one has, after place words that both have.
	const shared = place === -1 ? a.length : place;
	if ( shared === a.length && shared === b.length ) {
		return 0;
	}
	const isInA = ( a[ shared ] ?? Infinity ) < ( b[ shared ] ?? Infinity );
	// The order is reversed inside each word that they share.
	return isInA === ( shared % 2 === 0 ) ? 1 : -1;
};

// The runs of places next to each other where a word is.
const getBandRuns = ( ways, word ) => {
	const runs = [];
	ways.forEach( ( way, index ) => {
		if ( ! way.includes( word ) ) {
			return;
		}
		const last = runs[ runs.length - 1 ];
		if ( last && last[ 1 ] === index ) {
			last[ 1 ] = index + 1;
		} else {
			runs.push( [ index, index + 1 ] );
		}
	} );
	return runs;
};

/**
 * Where everything goes in the grid. The first, third and other odd words are
 * across, as bands of columns, and the others down, as bands of rows. Up to
 * two words each way, each word is one band; past that, a word can be more
 * than one.
 *
 * @param {Array} sets { positions } for each word.
 * @return {Object} { columns, rows, cells, bands }: the words each column and
 *                  row is for; a cell for each way the words meet that has
 *                  verses, { column, row, sets, positions }; and the bands
 *                  that make up each word, { set, columns, rows }, from the
 *                  first to after the last.
 */
export function getVennGrid( sets ) {
	const regions = getRegions( sets );
	const across = sets
		.map( ( set, index ) => index )
		.filter( ( index ) => index % 2 === 0 );
	const down = sets
		.map( ( set, index ) => index )
		.filter( ( index ) => index % 2 === 1 );
	const key = ( words ) => words.join( ',' );
	// Only the ways that have verses.
	const getWays = ( words ) => {
		const used = new Map(
			regions.map( ( region ) => {
				const way = region.sets.filter( ( index ) =>
					words.includes( index )
				);
				return [ key( way ), way ];
			} )
		);
		return [ ...used.values() ].sort( compareWays );
	};
	const columns = getWays( across );
	const rows = getWays( down );
	const columnOf = new Map(
		columns.map( ( way, index ) => [ key( way ), index ] )
	);
	const rowOf = new Map(
		rows.map( ( way, index ) => [ key( way ), index ] )
	);
	const cells = regions.map( ( region ) => ( {
		column: columnOf.get(
			key( region.sets.filter( ( index ) => across.includes( index ) ) )
		),
		row: rowOf.get(
			key( region.sets.filter( ( index ) => down.includes( index ) ) )
		),
		sets: region.sets,
		positions: region.positions,
	} ) );
	const bands = sets.flatMap( ( set, index ) =>
		across.includes( index )
			? getBandRuns( columns, index ).map( ( run ) => ( {
					set: index,
					columns: run,
					rows: [ 0, rows.length ],
			  } ) )
			: getBandRuns( rows, index ).map( ( run ) => ( {
					set: index,
					columns: [ 0, columns.length ],
					rows: run,
			  } ) )
	);
	return { columns, rows, cells, bands };
}
