// External
import clamp from 'lodash/clamp.js';

// The least a map is shrunk to fit the screen, so that it can be read. The
// reader can zoom out further.
const MIN_FIT_SCALE = 0.65;
// How far the reader can zoom, compared with how it's first shown.
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 8;
// How much each pixel scrolled enlarges the map, and each key press.
const WHEEL_SPEED = 0.0015;
// Browsers send much smaller amounts when it's a pinch on a trackpad.
const PINCH_SPEED = 0.01;
const KEY_ZOOM = 1.2;
export const KEY_ZOOMS = {
	'+': KEY_ZOOM,
	'=': KEY_ZOOM,
	'-': 1 / KEY_ZOOM,
};

/**
 * @param {WheelEvent} event
 * @return {number} How many times larger the map is to be.
 */
export const getWheelZoom = ( { deltaY, deltaMode, ctrlKey } ) => {
	// Some mice count in lines rather than pixels.
	const pixels = deltaY * ( deltaMode ? 16 : 1 );
	return Math.exp( -pixels * ( ctrlKey ? PINCH_SPEED : WHEEL_SPEED ) );
};

const getFitScale = ( bounds, size ) =>
	Math.min( size.width / bounds.width, size.height / bounds.height );

// The middle of the screen stays on the map, so that it can't be lost.
const keepOnMap = ( view, { left, top, width, height } ) => ( {
	...view,
	x: clamp( view.x, left, left + width ),
	y: clamp( view.y, top, top + height ),
} );

// A place for the middle of the screen that shows nothing beyond the map's
// edges, or the map's middle if it all fits.
const keepWithin = ( middle, start, length, shown ) =>
	shown >= length
		? start + length / 2
		: clamp( middle, start + shown / 2, start + length - shown / 2 );

/**
 * How the flat map is seen, when it's first shown and each time it changes. All
 * of it, if it can be read at that size, until the reader moves it or zooms.
 *
 * A view is { x, y, scale, isMoved }: the place in the map that's in the middle
 * of the screen, how many pixels there are to a unit, and whether the reader
 * has changed it.
 *
 * @param {Object}  options
 * @param {Object=} options.view   How it was seen before.
 * @param {Object}  options.bounds The map's area: { left, top, width, height }.
 * @param {Object}  options.size   The screen's, in pixels: { width, height }.
 * @param {Object=} options.target Somewhere to show: { x, y }.
 * @return {Object} The view.
 */
export function getView( { view, bounds, size, target } ) {
	const { x, y } = target ||
		view || {
			x: bounds.left + bounds.width / 2,
			y: bounds.top + bounds.height / 2,
		};
	if ( view?.isMoved ) {
		return keepOnMap( { ...view, x, y }, bounds );
	}
	const scale = Math.max( getFitScale( bounds, size ), MIN_FIT_SCALE );
	return {
		x: keepWithin( x, bounds.left, bounds.width, size.width / scale ),
		y: keepWithin( y, bounds.top, bounds.height, size.height / scale ),
		scale,
		isMoved: false,
	};
}

/**
 * @param {Object} view   As getView gives it.
 * @param {number} x      How far to move the map on screen, in pixels.
 * @param {number} y
 * @param {Object} bounds The map's area.
 * @return {Object} The new view.
 */
export const moveView = ( view, x, y, bounds ) =>
	keepOnMap(
		{
			...view,
			x: view.x - x / view.scale,
			y: view.y - y / view.scale,
			isMoved: true,
		},
		bounds
	);

/**
 * @param {Object} view           As getView gives it.
 * @param {number} amount         How many times larger the map is to be.
 * @param {Object} point          What stays where it is, in pixels from the
 *                                middle of the screen: { x, y }.
 * @param {Object} options
 * @param {Object} options.bounds The map's area.
 * @param {Object} options.size   The screen's.
 * @return {Object} The new view.
 */
export function zoomView( view, amount, point, { bounds, size } ) {
	const fit = getFitScale( bounds, size );
	const scale = clamp(
		view.scale * amount,
		// So that all of a large map can be seen.
		Math.min( fit, MIN_FIT_SCALE ) * MIN_ZOOM,
		Math.max( fit, MIN_FIT_SCALE ) * MAX_ZOOM
	);
	return keepOnMap(
		{
			x: view.x + point.x / view.scale - point.x / scale,
			y: view.y + point.y / view.scale - point.y / scale,
			scale,
			isMoved: true,
		},
		bounds
	);
}

/**
 * @param {Object} view
 * @param {Object} size
 * @return {string} The viewBox of a drawing that fills the screen.
 */
export const getViewBox = ( { x, y, scale }, { width, height } ) =>
	[
		x - width / scale / 2,
		y - height / scale / 2,
		width / scale,
		height / scale,
	].join( ' ' );
