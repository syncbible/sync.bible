// How far the pointer moves, in pixels, before it's a drag and not a click.
export const THRESHOLD = 5;
// How freely the other nodes move during a drag, from 0 to 1.
const FREEDOM = 0.3;
// How much of that is left after each frame that the pointer hasn't moved, so
// that they come to rest, and when to stop.
const SLOWING = 0.95;
const LEAST_FREEDOM = 0.01;

/**
 * Moves a node that's being dragged, with the others moving out of the way.
 *
 * @param {Function} layout Like startLiveLayout's or startLiveLayout3d's.
 * @param {Function} show   Called with where the nodes are, for each frame.
 * @return {Object} { isStill, moveTo, finish, stop }. IsStill is whether only the
 *                  dragged node moves, as there's to be less motion. Call moveTo
 *                  with where it's been dragged to, and finish when it's
 *                  dropped, which returns where the nodes are. It can take some
 *                  milliseconds to let them come to rest first.
 */
export function startLiveDrag( layout, show ) {
	const isStill = window.matchMedia(
		'(prefers-reduced-motion: reduce)'
	).matches;
	let target;
	let freedom = 0;
	let frame = null;

	const moveOn = () => {
		const places = layout( target, freedom );
		freedom *= SLOWING;
		return places;
	};
	const runFrame = () => {
		show( moveOn() );
		frame =
			freedom > LEAST_FREEDOM
				? window.requestAnimationFrame( runFrame )
				: null;
	};
	const stop = () => window.cancelAnimationFrame( frame );

	return {
		isStill,
		moveTo( place ) {
			target = place;
			if ( isStill ) {
				show( moveOn() );
				return;
			}
			freedom = FREEDOM;
			frame = frame || window.requestAnimationFrame( runFrame );
		},
		finish( settlingTime = 0 ) {
			stop();
			const end = window.performance.now() + settlingTime;
			let places;
			do {
				places = moveOn();
			} while (
				freedom > LEAST_FREEDOM &&
				window.performance.now() < end
			);
			return places;
		},
		stop,
	};
}
