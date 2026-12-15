// How long to scroll for, in milliseconds.
const DURATION = 200;
// How long to keep following the target after that, in case the layout is
// still settling.
const SETTLE = 200;

/**
 * Scrolls smoothly to a position that can move on the way, e.g. because a
 * panel is sliding open and the text is being wrapped to a narrower width.
 *
 * @param {Element}  scroller  The element to scroll.
 * @param {Function} getTarget Returns the position to scroll to.
 * @return {Function} Stops scrolling.
 */
export const animateScroll = ( scroller, getTarget ) => {
	const startPosition = scroller.scrollTop;
	let start = null;
	let lastTarget = null;
	let frame = null;

	const animation = ( currentTime ) => {
		if ( start === null ) {
			start = currentTime;
		}
		const elapsed = currentTime - start;
		const progress = Math.min( elapsed / DURATION, 1 );
		const target = getTarget();

		// After arriving, only scroll if the target moves, so as not to undo
		// any scrolling by the reader.
		if ( target !== lastTarget ) {
			// Ease out quad for smoother deceleration
			const ease = 1 - Math.pow( 1 - progress, 2 );
			scroller.scrollTop =
				startPosition + ( target - startPosition ) * ease;
		}
		// Not until it has arrived, so the last step is always taken.
		if ( progress === 1 ) {
			lastTarget = target;
		}

		if ( elapsed < DURATION + SETTLE ) {
			frame = requestAnimationFrame( animation );
		}
	};

	frame = requestAnimationFrame( animation );
	return () => cancelAnimationFrame( frame );
};
