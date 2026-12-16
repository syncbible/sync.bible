// Fewer rounds for big maps, so that opening a node doesn't take long.
const getRounds = ( count ) =>
	Math.round( Math.min( 300, Math.max( 100, 50000 / count ) ) );
const TIDYING_ROUNDS = 100;
// How much of its speed a node keeps from one round to the next.
const DAMPING = 0.6;
const REPULSION = 40;
// How much the nodes that were already there move, next to new ones.
const SETTLED_MOVE = 0.4;
// The least room between two nodes.
const GAP = 6;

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

const isOverlapping = ( a, b ) => {
	const { x, y } = getOverlap( a, b );
	return x > 0.01 && y > 0.01;
};

// Push apart every two nodes that overlap, whichever way is shorter. The one
// joined to less moves more. Returns whether there were any.
const separate = ( items, fixedId ) => {
	let hasOverlaps = false;
	for ( let i = 0; i < items.length; i++ ) {
		const a = items[ i ];
		for ( let j = i + 1; j < items.length; j++ ) {
			const b = items[ j ];
			if ( ! isOverlapping( a, b ) ) {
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
			if ( a.id === fixedId ) {
				shareA = 0;
			} else if ( b.id === fixedId ) {
				shareA = 1;
			}
			a[ axis ] -= direction * overlap[ axis ] * shareA;
			b[ axis ] += direction * overlap[ axis ] * ( 1 - shareA );
		}
	}
	return hasOverlaps;
};

// Move whatever still overlaps to the nearest free place, the busiest nodes
// choosing first.
const placeInTurn = ( items, fixedId ) => {
	const placed = [];
	[ ...items ]
		.sort(
			( a, b ) =>
				( b.id === fixedId ) - ( a.id === fixedId ) || b.lines - a.lines
		)
		.forEach( ( item ) => {
			const { x, y } = item;
			const isTaken = () =>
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

/**
 * Find places for the nodes of a map, near the ones they're joined to and
 * without overlapping. It's always the same for the same nodes and places.
 *
 * @param {Object} options
 * @param {Array}  options.nodes   Each { id, x, y, width, top, bottom,
 *                                 isSettled }: where to start from, the room it
 *                                 needs around that, and whether it was already
 *                                 on the map, in which case it moves less.
 * @param {Array}  options.edges   Pairs of ids.
 * @param {string} options.fixedId The node that doesn't move.
 * @return {Map} Each id's { x, y }.
 */
export function layoutMap( { nodes, edges, fixedId } ) {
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

	const rounds = getRounds( items.length );
	for ( let round = 0; round < rounds; round++ ) {
		const cooling = 1 - round / rounds;

		// Every node pushes the others away, the busy ones harder.
		for ( let i = 0; i < items.length; i++ ) {
			const a = items[ i ];
			for ( let j = i + 1; j < items.length; j++ ) {
				const b = items[ j ];
				const x = b.x - a.x || 0.1;
				const y = b.y - a.y || 0.1;
				const push =
					( REPULSION * cooling ) / Math.max( x * x + y * y, 100 );
				a.speedX -= x * push * b.lines;
				a.speedY -= y * push * b.lines;
				b.speedX += x * push * a.lines;
				b.speedY += y * push * a.lines;
			}
		}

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
			if ( item.id !== fixedId ) {
				const move = item.isSettled ? SETTLED_MOVE : 1;
				item.x += item.speedX * move;
				item.y += item.speedY * move;
			}
		} );
		// Only once they're about in place, so that they can pass each other.
		if ( round > rounds / 2 ) {
			separate( items, fixedId );
		}
	}

	for ( let round = 0; round < TIDYING_ROUNDS; round++ ) {
		if ( ! separate( items, fixedId ) ) {
			break;
		}
	}
	placeInTurn( items, fixedId );
	return new Map( items.map( ( { id, x, y } ) => [ id, { x, y } ] ) );
}
