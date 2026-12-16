// Fewer rounds for big maps, so that opening a node doesn't take long.
const getRounds = ( count ) =>
	Math.round( Math.min( 300, Math.max( 100, 50000 / count ) ) );
const TIDYING_ROUNDS = 100;
// Fewer for each frame of a drag, and the furthest a node goes in one, so that
// they glide rather than jump.
const LIVE_TIDYING_ROUNDS = 6;
const MAX_LIVE_MOVE = 12;
// How much of its speed a node keeps from one round to the next.
const DAMPING = 0.6;
const REPULSION = 40;
// How near nodes have to be to push each other when nothing joins them, even by
// way of others. There'd be nothing to stop them going on for ever.
const ISLAND_REACH = 200;
// How much the nodes that were already there move, next to new ones.
const SETTLED_MOVE = 0.4;
// The least room between two nodes.
const GAP = 6;

// The most pairs of lines to compare when untangling, so that opening a node
// doesn't take long on a big map.
const MAX_COMPARISONS = 10000000;
const UNTANGLING_PASSES = 4;

// The room a node needs around it for what it's joined to.
const getReach = ( { lines } ) => ( lines > 1 ? 22 * Math.sqrt( lines ) : 0 );

// How far apart two joined nodes settle, so that there's room around both.
const getLineLength = ( a, b ) => 60 + getReach( a ) + getReach( b );

// How far two nodes overlap each way, or less than 0 if they don't.
const getOverlap = ( a, b ) => ( {
	x: ( a.width + b.width ) / 2 + GAP - Math.abs( a.x - b.x ),
	y:
		Math.min( a.y + a.bottom, b.y + b.bottom ) -
		Math.max( a.y + a.top, b.y + b.top ) +
		GAP,
} );

// Called too often to make an object each time, as getOverlap does.
const isOverlapping = ( a, b ) =>
	Math.abs( a.x - b.x ) < ( a.width + b.width ) / 2 + GAP - 0.01 &&
	a.y + a.top < b.y + b.bottom + GAP - 0.01 &&
	b.y + b.top < a.y + a.bottom + GAP - 0.01;

// Push apart every two nodes that overlap, whichever way is shorter. The one
// joined to less moves more. Returns whether there were any.
const separate = ( items ) => {
	let hasOverlaps = false;
	for ( let i = 0; i < items.length; i++ ) {
		const a = items[ i ];
		for ( let j = i + 1; j < items.length; j++ ) {
			const b = items[ j ];
			if ( ( a.isFixed && b.isFixed ) || ! isOverlapping( a, b ) ) {
				continue;
			}
			hasOverlaps = true;
			const overlap = getOverlap( a, b );
			const axis = overlap.x < overlap.y ? 'x' : 'y';
			const direction =
				axis === 'x'
					? Math.sign( b.x - a.x ) || 1
					: Math.sign(
							b.y +
								( b.top + b.bottom ) / 2 -
								a.y -
								( a.top + a.bottom ) / 2
					  ) || 1;
			let shareA = b.lines / ( a.lines + b.lines );
			if ( a.isFixed ) {
				shareA = 0;
			} else if ( b.isFixed ) {
				shareA = 1;
			}
			a[ axis ] -= direction * overlap[ axis ] * shareA;
			b[ axis ] += direction * overlap[ axis ] * ( 1 - shareA );
		}
	}
	return hasOverlaps;
};

const tidy = ( items, rounds ) => {
	for ( let round = 0; round < rounds; round++ ) {
		if ( ! separate( items ) ) {
			break;
		}
	}
};

// Move whatever still overlaps to the nearest free place, the busiest nodes
// choosing first.
const placeInTurn = ( items ) => {
	const placed = [];
	[ ...items ]
		.sort(
			( a, b ) =>
				Boolean( b.isFixed ) - Boolean( a.isFixed ) || b.lines - a.lines
		)
		.forEach( ( item ) => {
			const { x, y } = item;
			const isTaken = () =>
				! item.isFixed &&
				placed.some( ( other ) => isOverlapping( item, other ) );
			// Around in a widening spiral.
			for ( let step = 1; isTaken(); step++ ) {
				const distance = 6 * Math.sqrt( step );
				item.x = x + distance * Math.cos( step * 2.4 );
				item.y = y + distance * Math.sin( step * 2.4 );
			}
			placed.push( item );
		} );
};

// Which side of the line from a to b something is on.
const getSide = ( a, b, c ) =>
	( b.x - a.x ) * ( c.y - a.y ) - ( b.y - a.y ) * ( c.x - a.x );

// Whether two lines cross, each a pair of nodes. Lines that meet at a node
// don't.
const isCrossing = ( link, other ) => {
	const a = link[ 0 ];
	const b = link[ 1 ];
	const c = other[ 0 ];
	const d = other[ 1 ];
	return (
		a !== c &&
		a !== d &&
		b !== c &&
		b !== d &&
		getSide( a, b, c ) > 0 !== getSide( a, b, d ) > 0 &&
		getSide( c, d, a ) > 0 !== getSide( c, d, b ) > 0
	);
};

/**
 * @param {Array} nodes Each { id, x, y }.
 * @param {Array} edges Pairs of ids.
 * @return {number} How many times the lines between the nodes cross.
 */
export function countCrossings( nodes, edges ) {
	const byId = new Map( nodes.map( ( node ) => [ node.id, node ] ) );
	const links = edges.map( ( ends ) => ends.map( ( id ) => byId.get( id ) ) );
	return links.reduce(
		( total, link, index ) =>
			total +
			links
				.slice( index + 1 )
				.filter( ( other ) => isCrossing( link, other ) ).length,
		0
	);
}

// Places to try for a node: around what it's joined to, at a few distances.
const getCandidates = ( item, joined ) => {
	const centre = {
		x: joined.reduce( ( sum, { x } ) => sum + x, 0 ) / joined.length,
		y: joined.reduce( ( sum, { y } ) => sum + y, 0 ) / joined.length,
	};
	const length = getLineLength(
		item,
		joined.reduce( ( a, b ) => ( a.lines > b.lines ? a : b ) )
	);
	const distances =
		joined.length > 1
			? [ 0, 0.25, 0.5, 1, 1.5 ]
			: [ 0.6, 0.8, 1, 1.25, 1.5 ];
	return distances.flatMap( ( distance ) =>
		Array.from( { length: distance ? 16 : 1 }, ( _, index ) => {
			const angle = ( index / 16 ) * 2 * Math.PI;
			return {
				x: centre.x + distance * length * Math.cos( angle ),
				y: centre.y + distance * length * Math.sin( angle ),
			};
		} )
	);
};

// Move nodes whose lines cross others to wherever nearby they cross fewest,
// taking along whatever is only joined to them.
const untangle = ( items, links ) => {
	let comparisons = 0;
	const joinedTo = new Map( items.map( ( item ) => [ item, [] ] ) );
	links.forEach( ( [ a, b ] ) => {
		joinedTo.get( a ).push( b );
		joinedTo.get( b ).push( a );
	} );

	for ( let pass = 0; pass < UNTANGLING_PASSES; pass++ ) {
		let hasMoved = false;
		for ( const item of items ) {
			if ( item.isFixed ) {
				continue;
			}
			const followers = joinedTo
				.get( item )
				.filter( ( { lines, isFixed } ) => lines === 1 && ! isFixed );
			const group = [ item, ...followers ];
			const inGroup = new Set( group );
			const joined = joinedTo
				.get( item )
				.filter( ( other ) => ! inGroup.has( other ) );
			if ( ! joined.length ) {
				continue;
			}
			const groupLinks = links.filter(
				( [ a, b ] ) => inGroup.has( a ) || inGroup.has( b )
			);
			const otherLinks = links.filter(
				( [ a, b ] ) => ! inGroup.has( a ) && ! inGroup.has( b )
			);
			const others = items.filter( ( other ) => ! inGroup.has( other ) );
			// Stops counting once there are too many.
			const count = ( most ) => {
				let crossings = 0;
				for ( const link of groupLinks ) {
					for ( const other of otherLinks ) {
						if ( isCrossing( link, other ) ) {
							crossings++;
						}
					}
					comparisons += otherLinks.length;
					if ( crossings >= most ) {
						break;
					}
				}
				return crossings;
			};
			const moveTo = ( { x, y } ) => {
				const moveX = x - item.x;
				const moveY = y - item.y;
				group.forEach( ( member ) => {
					member.x += moveX;
					member.y += moveY;
				} );
			};

			const start = { x: item.x, y: item.y };
			let best = start;
			let fewest = count( Infinity );
			if ( ! fewest ) {
				continue;
			}
			// The nearest that's as good as any is the one that's used.
			const candidates = getCandidates( item, joined )
				.map( ( place ) => ( {
					...place,
					distance: Math.hypot(
						place.x - start.x,
						place.y - start.y
					),
				} ) )
				.sort( ( a, b ) => a.distance - b.distance );
			for ( const place of candidates ) {
				moveTo( place );
				const crossings = count( fewest );
				if (
					crossings < fewest &&
					! group.some( ( member ) =>
						others.some( ( other ) =>
							isOverlapping( member, other )
						)
					)
				) {
					fewest = crossings;
					best = place;
				}
				if ( ! fewest ) {
					break;
				}
			}
			moveTo( best );
			hasMoved = hasMoved || best !== start;
			if ( comparisons > MAX_COMPARISONS ) {
				return;
			}
		}
		if ( ! hasMoved ) {
			return;
		}
	}
};

// Every node pushes the others away, the busy ones harder. This is most of the
// work, and is several times faster with the numbers in arrays of their own.
const pushApart = ( items, cooling ) => {
	const count = items.length;
	const xs = Float64Array.from( items, ( { x } ) => x );
	const ys = Float64Array.from( items, ( { y } ) => y );
	const lines = Float64Array.from( items, ( item ) => item.lines );
	const islands = Int32Array.from( items, ( { island } ) => island );
	const pushX = new Float64Array( count );
	const pushY = new Float64Array( count );
	for ( let a = 0; a < count; a++ ) {
		for ( let b = a + 1; b < count; b++ ) {
			const x = xs[ b ] - xs[ a ] || 0.1;
			const y = ys[ b ] - ys[ a ] || 0.1;
			const squared = x * x + y * y;
			if (
				islands[ a ] !== islands[ b ] &&
				squared > ISLAND_REACH * ISLAND_REACH
			) {
				continue;
			}
			const push = ( REPULSION * cooling ) / Math.max( squared, 100 );
			pushX[ a ] -= x * push * lines[ b ];
			pushY[ a ] -= y * push * lines[ b ];
			pushX[ b ] += x * push * lines[ a ];
			pushY[ b ] += y * push * lines[ a ];
		}
	}
	items.forEach( ( item, index ) => {
		item.speedX += pushX[ index ];
		item.speedY += pushY[ index ];
	} );
};

// Give the nodes that are joined, even by way of others, the same number.
const numberIslands = ( items, links ) => {
	const joinedTo = new Map( items.map( ( item ) => [ item, [] ] ) );
	links.forEach( ( [ a, b ] ) => {
		joinedTo.get( a ).push( b );
		joinedTo.get( b ).push( a );
	} );
	items.forEach( ( first, number ) => {
		const waiting = first.island === undefined ? [ first ] : [];
		while ( waiting.length ) {
			const item = waiting.pop();
			if ( item.island === undefined ) {
				item.island = number;
				waiting.push( ...joinedTo.get( item ) );
			}
		}
	} );
};

// The nodes with how many lines each has and how fast it's moving, and the lines
// as pairs of those.
const prepare = ( { nodes, edges } ) => {
	const items = nodes.map( ( node ) => ( {
		...node,
		lines: 0,
		speedX: 0,
		speedY: 0,
	} ) );
	const byId = new Map( items.map( ( item ) => [ item.id, item ] ) );
	const links = edges.map( ( [ from, to ] ) => {
		const ends = [ byId.get( from ), byId.get( to ) ];
		ends.forEach( ( end ) => end.lines++ );
		return ends;
	} );
	numberIslands( items, links );
	return { items, byId, links };
};

const getPlaces = ( items ) =>
	new Map( items.map( ( { id, x, y } ) => [ id, { x, y } ] ) );

// Move every node a little, less the lower cooling is, and no further than
// furthest.
const moveNodes = ( items, links, cooling, furthest = Infinity ) => {
	pushApart( items, cooling );

	// Lines hold the nodes they join together.
	links.forEach( ( [ a, b ] ) => {
		const x = b.x + b.speedX - a.x - a.speedX || 0.1;
		const y = b.y + b.speedY - a.y - a.speedY || 0.1;
		const distance = Math.hypot( x, y );
		const pull =
			( ( distance - getLineLength( a, b ) ) / distance ) *
			( cooling / Math.sqrt( Math.min( a.lines, b.lines ) ) );
		// The one with fewer lines moves more.
		const shareA = b.lines / ( a.lines + b.lines );
		a.speedX += x * pull * shareA;
		a.speedY += y * pull * shareA;
		b.speedX -= x * pull * ( 1 - shareA );
		b.speedY -= y * pull * ( 1 - shareA );
	} );

	items.forEach( ( item ) => {
		item.speedX *= DAMPING;
		item.speedY *= DAMPING;
		if ( ! item.isFixed ) {
			const speed = Math.hypot( item.speedX, item.speedY );
			const move =
				( item.isSettled ? SETTLED_MOVE : 1 ) *
				Math.min( 1, furthest / ( speed || 1 ) );
			item.x += item.speedX * move;
			item.y += item.speedY * move;
		}
	} );
};

/**
 * Find places for the nodes of a map, near the ones they're joined to and
 * without overlapping, and with as few lines crossing as it can manage. It's
 * always the same for the same nodes and places.
 *
 * @param {Object} options
 * @param {Array}  options.nodes   Each { id, x, y, width, top, bottom,
 *                                 isSettled, isFixed }: where to start from, the
 *                                 room it needs around that, whether it was
 *                                 already on the map, in which case it moves
 *                                 less, and whether it doesn't move at all.
 * @param {Array}  options.edges   Pairs of ids.
 * @param {boolean=} options.isSpacedOut Whether they're spread out already, as
 *                                 by startLiveLayout, so that it only has to see
 *                                 to overlaps and crossings.
 * @param {boolean=} options.isRough Whether to leave lines crossing, which is a
 *                                 lot quicker, as there's more to add.
 * @return {Map} Each id's { x, y }.
 */
export function layoutMap( {
	nodes,
	edges,
	isSpacedOut = false,
	isRough = false,
} ) {
	const { items, links } = prepare( { nodes, edges } );
	const rounds = isSpacedOut ? 0 : getRounds( items.length );
	for ( let round = 0; round < rounds; round++ ) {
		const cooling = 1 - round / rounds;

		moveNodes( items, links, cooling );
		// Only once they're about in place, so that they can pass each other.
		if ( round > rounds / 2 ) {
			separate( items );
		}
	}

	tidy( items, TIDYING_ROUNDS );
	placeInTurn( items );
	if ( ! isRough ) {
		untangle( items, links );
	}
	return getPlaces( items );
}

/**
 * Lay out a map a little at a time, while one of its nodes is dragged. It's
 * quick enough for every frame, but doesn't try to stop lines crossing.
 *
 * @param {Object}   options
 * @param {Array}    options.nodes     As for layoutMap.
 * @param {Array}    options.edges     Pairs of ids.
 * @param {string}   options.id        The node being dragged, which is fixed.
 * @param {string[]} options.followers What to take along with it.
 * @return {Function} Call this for every frame with the dragged node's { x, y }
 *                    and how freely the others move, from 0 for not at all to
 *                    1. Returns each id's { x, y }.
 */
export function startLiveLayout( { nodes, edges, id, followers } ) {
	const { items, byId, links } = prepare( { nodes, edges } );
	const group = [ id, ...followers ].map( ( member ) => byId.get( member ) );
	const [ dragged ] = group;
	return ( { x, y }, amount ) => {
		const moveX = x - dragged.x;
		const moveY = y - dragged.y;
		group.forEach( ( member ) => {
			member.x += moveX;
			member.y += moveY;
		} );
		if ( amount ) {
			moveNodes( items, links, amount, MAX_LIVE_MOVE );
			tidy( items, LIVE_TIDYING_ROUNDS );
		}
		return getPlaces( items );
	};
}

/**
 * Find what to take along when a node is dragged: the closed nodes that are
 * only joined to it.
 *
 * @param {string} id        The node being dragged.
 * @param {Object} map
 * @param {Array}  map.nodes Each { id, isOpen }.
 * @param {Array}  map.edges Each { ends }, a pair of ids.
 * @return {string[]} Their ids.
 */
export function getFollowers( id, { nodes, edges } ) {
	const joined = new Map( nodes.map( ( node ) => [ node.id, [] ] ) );
	edges.forEach( ( { ends: [ a, b ] } ) => {
		joined.get( a ).push( b );
		joined.get( b ).push( a );
	} );
	return nodes
		.filter( ( { id: other, isOpen } ) => {
			const others = joined.get( other );
			return ! isOpen && others.length === 1 && others[ 0 ] === id;
		} )
		.map( ( node ) => node.id );
}
