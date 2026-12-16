// External
import clamp from 'lodash/clamp.js';

// Lays out the verse map in three dimensions, and works out where that is on
// screen. X goes right, y down and z towards the reader.

// Fewer rounds for big maps, so that opening a node doesn't take long.
const getRounds = ( count ) =>
	Math.round( Math.min( 200, Math.max( 60, 40000 / count ) ) );
// How much of its speed a node keeps from one round to the next.
const DAMPING = 0.6;
const REPULSION = 30;
// How near nodes have to be to push each other when nothing joins them, even by
// way of others.
const ISLAND_REACH = 260;
// The least room between two nodes, for their labels.
const MIN_DISTANCE = 75;
// How much the nodes that were already there move, next to new ones.
const SETTLED_MOVE = 0.4;
// The furthest a node goes in each frame of a drag.
const MAX_LIVE_MOVE = 12;
const MIN_LINE_LENGTH = 130;
// Turns each node on from the last by this, to spread them evenly on a sphere.
const GOLDEN_ANGLE = Math.PI * ( 3 - Math.sqrt( 5 ) );

// Radians for each pixel dragged.
const TURN_SPEED = 0.006;
// Not quite looking straight down, as which way is up would be lost.
const MAX_PITCH = 1.4;
// How far away the reader is, in radiuses of the map.
const EYE_DISTANCE = 3;
// Room around the map on screen, for the labels.
const PADDING = 30;
// The most a small map is enlarged to fill the screen.
const MAX_FIT = 2;

const AXES = [ 'x', 'y', 'z' ];

const getDistance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y, a.z - b.z );

// The size of sphere that a node needs for everything it's joined to.
const getReach = ( { joined } ) =>
	Math.max( MIN_LINE_LENGTH, 36 * Math.sqrt( joined.length ) );

// The size of the sphere around a node, which is nothing if it's on another's.
const getSphere = ( item ) =>
	item.joined.length > 2 ? getReach( item ) : MIN_DISTANCE;

// What only one line goes to can be on the sphere around the other end. Two
// busy ones need room for both.
const getLineLength = ( a, b ) =>
	Math.max( getReach( a ), getReach( b ) ) +
	( Math.min( a.joined.length, b.joined.length ) > 2
		? Math.min( getReach( a ), getReach( b ) ) / 2
		: 0 );

const prepare = ( { nodes, edges } ) => {
	const items = nodes.map( ( node ) => ( {
		...node,
		isSettled: node.x !== undefined,
		joined: [],
		speed: { x: 0, y: 0, z: 0 },
	} ) );
	const byId = new Map( items.map( ( item ) => [ item.id, item ] ) );
	const links = edges.map( ( [ from, to ] ) => {
		const [ a, b ] = [ byId.get( from ), byId.get( to ) ];
		a.joined.push( b );
		b.joined.push( a );
		return [ a, b ];
	} );
	return { items, byId, links };
};

const getPlaces = ( items ) =>
	new Map( items.map( ( { id, x, y, z } ) => [ id, { x, y, z } ] ) );

// Put the nodes that have no place yet on a sphere around what they're joined
// to, starting from the ones that do. Also gives each a number for its island:
// everything it's joined to, even by way of others.
const placeNew = ( items ) => {
	const visit = ( first, island ) => {
		first.island = island;
		const queue = [ first ];
		for ( const item of queue ) {
			const added = item.joined.filter( ( { x } ) => x === undefined );
			const reach = getReach( item );
			added.forEach( ( other, index ) => {
				const y = 1 - ( 2 * ( index + 0.5 ) ) / added.length;
				const across = Math.sqrt( 1 - y * y );
				const angle = index * GOLDEN_ANGLE;
				other.x = item.x + reach * across * Math.sin( angle );
				other.y = item.y - reach * y;
				other.z = item.z + reach * across * Math.cos( angle );
			} );
			item.joined.forEach( ( other ) => {
				if ( other.island === undefined ) {
					other.island = island;
					queue.push( other );
				}
			} );
		}
	};
	items
		.filter( ( { isSettled } ) => isSettled )
		.forEach( ( item ) => {
			if ( item.island === undefined ) {
				visit( item, item.id );
			}
		} );
	items.forEach( ( item ) => {
		if ( item.island !== undefined ) {
			return;
		}
		// To the right of everything so far.
		const placed = items.filter( ( { x } ) => x !== undefined );
		const right = Math.max( ...placed.map( ( { x } ) => x ) );
		item.x = placed.length ? right + getReach( item ) + MIN_DISTANCE : 0;
		item.y = 0;
		item.z = 0;
		visit( item, item.id );
	} );
};

// Move every node a little, less the lower cooling is, and no further than
// furthest.
const moveNodes = ( items, links, cooling, furthest = Infinity ) => {
	const reaches = items.map( getSphere );
	for ( let i = 0; i < items.length; i++ ) {
		const a = items[ i ];
		for ( let j = i + 1; j < items.length; j++ ) {
			const b = items[ j ];
			const x = b.x - a.x || 0.1;
			const y = b.y - a.y || 0.1;
			const z = b.z - a.z || 0.1;
			const squared = x * x + y * y + z * z;
			// What's beyond the spheres around both doesn't matter, or it would
			// push everything to the far side of them.
			const reach =
				a.island === b.island
					? 1.1 * ( reaches[ i ] + reaches[ j ] )
					: ISLAND_REACH;
			if ( squared > reach * reach ) {
				continue;
			}
			const push = ( REPULSION * cooling ) / Math.max( squared, 100 );
			const pushA = push * b.joined.length;
			const pushB = push * a.joined.length;
			a.speed.x -= x * pushA;
			a.speed.y -= y * pushA;
			a.speed.z -= z * pushA;
			b.speed.x += x * pushB;
			b.speed.y += y * pushB;
			b.speed.z += z * pushB;
		}
	}

	// Lines hold the nodes they join together.
	links.forEach( ( [ a, b ] ) => {
		const distance = getDistance( a, b ) || 0.1;
		const least = Math.min( a.joined.length, b.joined.length );
		const pull =
			( ( distance - getLineLength( a, b ) ) / distance ) *
			( cooling / Math.sqrt( least ) );
		// The one with fewer lines moves more.
		const shareA = b.joined.length / ( a.joined.length + b.joined.length );
		AXES.forEach( ( axis ) => {
			const move = ( b[ axis ] - a[ axis ] ) * pull;
			a.speed[ axis ] += move * shareA;
			b.speed[ axis ] -= move * ( 1 - shareA );
		} );
	} );

	items.forEach( ( item ) => {
		AXES.forEach( ( axis ) => ( item.speed[ axis ] *= DAMPING ) );
		if ( item.isFixed ) {
			return;
		}
		const { x, y, z } = item.speed;
		const move =
			( item.isSettled ? SETTLED_MOVE : 1 ) *
			Math.min( 1, furthest / ( Math.hypot( x, y, z ) || 1 ) );
		AXES.forEach(
			( axis ) => ( item[ axis ] += item.speed[ axis ] * move )
		);
	} );
};

// Push apart nodes that are too close. The one joined to less moves.
const separate = ( items ) => {
	for ( let i = 0; i < items.length; i++ ) {
		for ( let j = i + 1; j < items.length; j++ ) {
			const a = items[ i ];
			const b = items[ j ];
			if (
				Math.abs( a.x - b.x ) >= MIN_DISTANCE ||
				Math.abs( a.y - b.y ) >= MIN_DISTANCE ||
				( a.isFixed && b.isFixed )
			) {
				continue;
			}
			const distance = getDistance( a, b );
			if ( distance >= MIN_DISTANCE ) {
				continue;
			}
			let shareA =
				b.joined.length / ( a.joined.length + b.joined.length || 1 );
			if ( a.isFixed || b.isFixed ) {
				shareA = a.isFixed ? 0 : 1;
			}
			const move = ( MIN_DISTANCE - distance ) / ( distance || 1 );
			AXES.forEach( ( axis ) => {
				const gap = b[ axis ] - a[ axis ] || 0.1;
				a[ axis ] -= gap * move * shareA;
				b[ axis ] += gap * move * ( 1 - shareA );
			} );
		}
	}
};

/**
 * Find places for the nodes of a map, around the ones they're joined to. It's
 * the same each time.
 *
 * @param {Object} map
 * @param {Array}  map.nodes Each { id, x, y, z, isFixed }: where to start from,
 *                           if it's been placed before, and whether it has to
 *                           stay there.
 * @param {Array}  map.edges Pairs of ids.
 * @return {Map} Each id's { x, y, z }.
 */
export function layoutMap3d( { nodes, edges } ) {
	const { items, links } = prepare( { nodes, edges } );
	placeNew( items );
	const rounds = getRounds( items.length );
	for ( let round = 0; round < rounds; round++ ) {
		moveNodes( items, links, 1 - round / rounds );
		separate( items );
	}
	return getPlaces( items );
}

/**
 * Lay out a map while one of its nodes is dragged.
 *
 * @param {Object}   options
 * @param {Array}    options.nodes     As layoutMap3d takes, all with places.
 * @param {Array}    options.edges     Pairs of ids.
 * @param {string}   options.id        The node being dragged.
 * @param {string[]} options.followers What to take along with it.
 * @return {Function} Called with where it's been dragged to, { x, y, z }, and
 *                    how freely the others move, from 0 to 1. Returns where
 *                    they all are, as layoutMap3d does.
 */
export function startLiveLayout3d( { nodes, edges, id, followers } ) {
	const { items, byId, links } = prepare( { nodes, edges } );
	placeNew( items );
	const dragged = byId.get( id );
	dragged.isFixed = true;
	const group = followers.map( ( member ) => byId.get( member ) );
	return ( target, amount ) => {
		AXES.forEach( ( axis ) => {
			const move = target[ axis ] - dragged[ axis ];
			group.forEach( ( member ) => ( member[ axis ] += move ) );
			dragged[ axis ] = target[ axis ];
		} );
		if ( amount ) {
			moveNodes( items, links, amount, MAX_LIVE_MOVE );
		}
		return getPlaces( items );
	};
}

/**
 * @param {Map} places As layoutMap3d returns.
 * @return {Object} { centre, radius } of a sphere that they're all in.
 */
export function getFrame( places ) {
	const all = [ ...places.values() ];
	const centre = { x: 0, y: 0, z: 0 };
	if ( ! all.length ) {
		return { centre, radius: MIN_LINE_LENGTH };
	}
	AXES.forEach( ( axis ) => {
		const along = all.map( ( place ) => place[ axis ] );
		centre[ axis ] = ( Math.min( ...along ) + Math.max( ...along ) ) / 2;
	} );
	const radius = Math.max(
		MIN_LINE_LENGTH,
		...all.map( ( place ) => getDistance( place, centre ) )
	);
	return { centre, radius };
}

// How much larger the map is on screen, at its centre.
const getSize = ( { width, height, radius, zoom } ) =>
	zoom *
	Math.min(
		MAX_FIT,
		Math.max( 50, Math.min( width, height ) / 2 - PADDING ) /
			( radius * 1.1 )
	);

/**
 * Find where a place is on screen.
 *
 * @param {Object} place  { x, y, z }
 * @param {Object} camera { yaw, pitch, zoom, centre, radius, width, height }:
 *                        how far the map is turned, in radians, and enlarged,
 *                        its frame from getFrame, and the screen's size.
 * @return {Object} { x, y, scale, depth }, where scale is how much larger things
 *                  are there, and depth goes from -1 at the back to 1 at the
 *                  front.
 */
export function project( place, camera ) {
	const { yaw, pitch, centre, radius, width, height } = camera;
	const x = place.x - centre.x;
	const y = place.y - centre.y;
	const z = place.z - centre.z;
	const across = x * Math.cos( yaw ) + z * Math.sin( yaw );
	const towards = z * Math.cos( yaw ) - x * Math.sin( yaw );
	const down = y * Math.cos( pitch ) + towards * Math.sin( pitch );
	const near = towards * Math.cos( pitch ) - y * Math.sin( pitch );
	const eye = radius * EYE_DISTANCE;
	// A node can be dragged outside of the frame, but not behind the reader.
	const scale =
		( getSize( camera ) * eye ) / Math.max( eye - near, radius / 2 );
	return {
		x: width / 2 + across * scale,
		y: height / 2 + down * scale,
		scale,
		depth: near / radius,
	};
}

/**
 * @param {Object} camera As project takes.
 * @param {number} x      How far the pointer was dragged, in pixels.
 * @param {number} y
 * @return {Object} The camera with the map turned that way.
 */
export const turn = ( camera, x, y ) => ( {
	...camera,
	yaw: camera.yaw + x * TURN_SPEED,
	pitch: clamp( camera.pitch + y * TURN_SPEED, -MAX_PITCH, MAX_PITCH ),
} );

/**
 * @param {Object} place  { x, y, z }
 * @param {number} x      How far to move it on screen, in pixels.
 * @param {number} y
 * @param {Object} camera As project takes.
 * @return {Object} Where that is: { x, y, z }, as near to the reader as before.
 */
export function moveInView( place, x, y, camera ) {
	const { yaw, pitch } = camera;
	const { scale } = project( place, camera );
	const across = x / scale;
	const down = y / scale;
	const towards = down * Math.sin( pitch );
	return {
		x: place.x + across * Math.cos( yaw ) - towards * Math.sin( yaw ),
		y: place.y + down * Math.cos( pitch ),
		z: place.z + across * Math.sin( yaw ) + towards * Math.cos( yaw ),
	};
}

/**
 * @param {Object} place  { x, y, z }
 * @param {Object} camera As project takes.
 * @return {Object} The camera with the map turned so that the place is in front,
 *                  as nearly as it can be.
 */
export function faceNode( place, camera ) {
	const x = place.x - camera.centre.x;
	const y = place.y - camera.centre.y;
	const z = place.z - camera.centre.z;
	const flat = Math.hypot( x, z );
	if ( Math.hypot( flat, y ) < 1 ) {
		return camera;
	}
	const full = 2 * Math.PI;
	const yaw = flat < 1 ? camera.yaw : Math.atan2( -x, z );
	return {
		...camera,
		yaw: yaw + full * Math.round( ( camera.yaw - yaw ) / full ),
		pitch: clamp( Math.atan2( -y, flat ), -MAX_PITCH, MAX_PITCH ),
	};
}
