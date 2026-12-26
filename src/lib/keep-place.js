// The chapters and verses are marked with data-place, e.g. "John 3" and
// "John 3:16", so the same text can be found again after it changes.
const getTop = ( scroller, element ) =>
	element.getBoundingClientRect().top -
	scroller.getBoundingClientRect().top;

const findPlace = ( scroller, name ) => {
	const [ chapter, verse ] = name.split( ':' );
	// Versions can have fewer verses, so use the last one before it.
	for ( let number = Number( verse ) || 0; number > 0; number-- ) {
		const element = scroller.querySelector(
			`[data-place="${ chapter }:${ number }"]`
		);
		if ( element ) {
			return element;
		}
	}
	return scroller.querySelector( `[data-place="${ chapter }"]` );
};

/**
 * Finds what is being read: the first chapter or verse that starts in view, or
 * if one verse fills the whole view, that verse.
 *
 * @param {Element} scroller The element that scrolls.
 * @param {Object}  previous The place last returned by restorePlace. If it
 *                           hasn't been scrolled since then this is returned
 *                           again, so that changing back and forth between
 *                           versions doesn't slowly drift.
 * @return {Object|null} The place, to pass to restorePlace.
 */
export const getPlace = ( scroller, previous = null ) => {
	if ( previous ) {
		const element = findPlace( scroller, previous.name );
		if (
			element &&
			Math.abs( getTop( scroller, element ) - previous.restoredTo ) < 2
		) {
			return previous;
		}
	}

	let place = null;
	for ( const element of scroller.querySelectorAll( '[data-place]' ) ) {
		const top = getTop( scroller, element );
		const isBelowView = top >= scroller.clientHeight;
		if ( place && isBelowView ) {
			break;
		}
		place = { name: element.dataset.place, top };
		// Allow for positions that aren't whole pixels.
		if ( top > -1 ) {
			break;
		}
	}
	return place;
};

/**
 * Scrolls so that a place is where it was when getPlace found it.
 *
 * @param {Element} scroller The element that scrolls.
 * @param {Object}  place    From getPlace.
 * @return {Object|null} The place, and where it ended up, which is different
 *                       if there isn't enough text to scroll that far.
 */
export const restorePlace = ( scroller, place ) => {
	const element = findPlace( scroller, place.name );
	if ( ! element ) {
		return null;
	}
	const distance = getTop( scroller, element ) - place.top;
	if ( Math.abs( distance ) >= 1 ) {
		scroller.scrollTop += distance;
	}
	return { ...place, restoredTo: getTop( scroller, element ) };
};
