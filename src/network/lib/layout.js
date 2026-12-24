// Places the words so that linked ones are near each other: links pull, words
// push each other away, and everything's drawn a little to the middle.

// The least room between two words, in pixels.
export const GAP = 6;

const STEPS = 400;
// How far apart linked words settle, roughly.
const LENGTH = 70;
// Words further apart than this don't push each other, or groups with nothing
// to link them would drift off.
const REACH = LENGTH * 4;
const MIDDLE_PULL = 0.06;
const MOST_SEPARATIONS = 2000;
// An angle that spreads points evenly as they spiral out.
const SPIRAL = Math.PI * ( 3 - Math.sqrt( 5 ) );

// Push apart any two words that overlap, along whichever way is shorter. Gives
// whether any did.
const separate = ( nodes, places ) => {
	let hasMoved = false;
	nodes.forEach( ( one, index ) => {
		for ( let other = index + 1; other < nodes.length; other++ ) {
			const two = nodes[ other ];
			const [ a, b ] = [ places[ index ], places[ other ] ];
			const [ x, y ] = [ b.x - a.x, b.y - a.y ];
			const overX = ( one.width + two.width ) / 2 + GAP - Math.abs( x );
			const overY = ( one.height + two.height ) / 2 + GAP - Math.abs( y );
			if ( overX <= 0.5 || overY <= 0.5 ) {
				continue;
			}
			hasMoved = true;
			if ( overX < overY ) {
				const move = ( ( x < 0 ? -1 : 1 ) * overX ) / 2;
				a.x -= move;
				b.x += move;
			} else {
				const move = ( ( y < 0 ? -1 : 1 ) * overY ) / 2;
				a.y -= move;
				b.y += move;
			}
		}
	} );
	return hasMoved;
};

/**
 * @param {Array} nodes { id, width, height } for each word. Words that are
 *                      linked settle sooner if they're near in the list.
 * @param {Array} links { a, b } for each link.
 * @return {Map} { x, y } for the middle of each word, by its id.
 */
export function placeWords( nodes, links ) {
	const places = nodes.map( ( _, index ) => ( {
		x: Math.cos( index * SPIRAL ) * Math.sqrt( index ) * LENGTH,
		y: Math.sin( index * SPIRAL ) * Math.sqrt( index ) * LENGTH,
	} ) );
	const indexes = new Map( nodes.map( ( { id }, index ) => [ id, index ] ) );
	const ends = links.map( ( { a, b } ) => [
		indexes.get( a ),
		indexes.get( b ),
	] );
	for ( let step = 0; step < STEPS; step++ ) {
		// Less and less, so that they settle.
		const most = LENGTH * ( 1 - step / STEPS );
		const forces = places.map( ( { x, y } ) => ( {
			x: -x * MIDDLE_PULL,
			y: -y * MIDDLE_PULL,
		} ) );
		const push = ( a, b, amount ) => {
			const x = places[ b ].x - places[ a ].x;
			const y = places[ b ].y - places[ a ].y;
			forces[ a ].x -= x * amount;
			forces[ a ].y -= y * amount;
			forces[ b ].x += x * amount;
			forces[ b ].y += y * amount;
		};
		const getDistance = ( a, b ) =>
			Math.max(
				1,
				Math.hypot(
					places[ b ].x - places[ a ].x,
					places[ b ].y - places[ a ].y
				)
			);
		for ( let a = 0; a < nodes.length; a++ ) {
			for ( let b = a + 1; b < nodes.length; b++ ) {
				const distance = getDistance( a, b );
				if ( distance < REACH ) {
					push( a, b, ( LENGTH / distance ) ** 2 );
				}
			}
		}
		ends.forEach( ( [ a, b ] ) =>
			push( a, b, -getDistance( a, b ) / LENGTH )
		);
		forces.forEach( ( { x, y }, index ) => {
			const size = Math.hypot( x, y ) || 1;
			const move = Math.min( size, most ) / size;
			places[ index ].x += x * move;
			places[ index ].y += y * move;
		} );
	}
	for ( let count = 0; count < MOST_SEPARATIONS; count++ ) {
		if ( ! separate( nodes, places ) ) {
			break;
		}
	}
	return new Map( nodes.map( ( { id }, index ) => [ id, places[ index ] ] ) );
}
