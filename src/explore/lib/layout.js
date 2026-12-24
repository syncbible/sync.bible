// Where each verse is on the map. A verse never moves once it has a place, so
// the map keeps the shape that whoever's exploring remembers.

// The room each verse needs, in pixels.
export const WIDTH = 170;
export const HEIGHT = 64;

const DIRECTIONS = 16;
const MOST_RINGS = 40;
// How many pixels longer its lines can be to keep one from crossing a verse.
const CROSSING = 400;

const isFree = ( place, taken ) =>
	taken.every(
		( other ) =>
			Math.abs( other.x - place.x ) >= WIDTH ||
			Math.abs( other.y - place.y ) >= HEIGHT
	);

const getDistance = ( a, b ) => Math.hypot( a.x - b.x, a.y - b.y );

// Whether a line passes over a verse that isn't at either end of it.
const isCrossed = ( from, to, verse ) => {
	const steps = Math.ceil( getDistance( from, to ) / 20 );
	for ( let step = 1; step < steps; step++ ) {
		const x = from.x + ( ( to.x - from.x ) * step ) / steps;
		const y = from.y + ( ( to.y - from.y ) * step ) / steps;
		if (
			Math.abs( verse.x - x ) < WIDTH / 2 &&
			Math.abs( verse.y - y ) < HEIGHT / 2
		) {
			return true;
		}
	}
	return false;
};

// The free places in the nearest ring around a verse that has any.
const getPlacesAround = ( { x, y }, taken ) => {
	for ( let ring = 1; ring <= MOST_RINGS; ring++ ) {
		const free = Array.from( { length: DIRECTIONS }, ( _, index ) => {
			const angle = ( index / DIRECTIONS ) * Math.PI * 2;
			return {
				x: Math.round( x + Math.sin( angle ) * ring * WIDTH * 1.3 ),
				y: Math.round( y + Math.cos( angle ) * ring * HEIGHT * 1.6 ),
			};
		} ).filter( ( place ) => isFree( place, taken ) );
		if ( free.length ) {
			return free;
		}
	}
	return [];
};

const findPlace = ( linked, taken ) => {
	if ( ! taken.length ) {
		return { x: 0, y: 0 };
	}
	const near = linked.length ? linked : [ taken[ taken.length - 1 ] ];
	const getCost = ( place ) => {
		const lengths = near.map( ( other ) => getDistance( place, other ) );
		const crossings = linked.flatMap( ( other ) =>
			taken.filter(
				( verse ) => verse !== other && isCrossed( place, other, verse )
			)
		).length;
		const room = Math.min(
			...taken.map( ( other ) => getDistance( place, other ) )
		);
		return (
			lengths.reduce( ( sum, length ) => sum + length, 0 ) /
				lengths.length +
			crossings * CROSSING -
			room / 2
		);
	};
	return near
		.flatMap( ( other ) => getPlacesAround( other, taken ) )
		.reduce( ( best, place ) =>
			getCost( place ) < getCost( best ) ? place : best
		);
};

/**
 * @param {string[]} ids    The verses on the map, in the order they were added.
 * @param {Array}    links  { from, to } for each link between them.
 * @param {Map}      before Where they were last time.
 * @return {Map} { x, y } for the middle of each verse, by its id. New ones are
 *               put near the verses they're linked to.
 */
export function placeVerses( ids, links, before ) {
	const places = new Map(
		ids
			.filter( ( id ) => before.has( id ) )
			.map( ( id ) => [ id, before.get( id ) ] )
	);
	ids.filter( ( id ) => ! places.has( id ) ).forEach( ( id ) => {
		const linked = links
			.filter( ( { from, to } ) => from === id || to === id )
			.map( ( { from, to } ) => places.get( from === id ? to : from ) )
			.filter( Boolean );
		places.set( id, findPlace( linked, [ ...places.values() ] ) );
	} );
	return places;
}
