// Where the arrow keys go when choosing words, books and chapters.

const clamp = ( number, min, max ) => Math.min( Math.max( number, min ), max );

// The arrow key that moves forwards in the text's direction.
const isForwards = ( key, isRTL ) =>
	key === ( isRTL ? 'ArrowLeft' : 'ArrowRight' );

/**
 * The place of a verse's first word, or its number if it has no words.
 *
 * @param {number} count How many words the verse has, counting its number.
 * @return {number} The word's place.
 */
export const getFirstWord = ( count ) => Math.min( 1, count - 1 );

/**
 * The word to move to in a list of verses. Each verse's first "word" is its
 * number.
 *
 * @param {number[]} verses        How many words each verse has to choose from,
 *                                 counting its number.
 * @param {Object}   current       The current position.
 * @param {number}   current.verse The verse's place in the list.
 * @param {number}   current.word  The word's place in the verse.
 * @param {string}   key           The key pressed.
 * @param {boolean}  isRTL         Whether the text is read from right to left.
 * @return {Object|null} The new position, or null if there isn't one.
 */
export const getNextWordPosition = ( verses, { verse, word }, key, isRTL ) => {
	const findVerse = ( step ) => {
		let next = verse + step;
		while ( verses[ next ] === 0 ) {
			next += step;
		}
		return verses[ next ] ? next : null;
	};
	const goToVerse = ( step, getWord ) => {
		const next = findVerse( step );
		return next === null
			? null
			: { verse: next, word: getWord( verses[ next ] ) };
	};

	switch ( key ) {
		case 'ArrowLeft':
		case 'ArrowRight':
			if ( isForwards( key, isRTL ) ) {
				return word < verses[ verse ] - 1
					? { verse, word: word + 1 }
					: goToVerse( 1, () => 0 );
			}
			return word > 0
				? { verse, word: word - 1 }
				: goToVerse( -1, ( count ) => count - 1 );
		case 'ArrowUp':
			return goToVerse( -1, getFirstWord );
		case 'ArrowDown':
			return goToVerse( 1, getFirstWord );
		case 'Home':
			return { verse, word: 0 };
		case 'End':
			return { verse, word: verses[ verse ] - 1 };
		default:
			return null;
	}
};

const overlaps = ( a, b, start, end ) =>
	a[ start ] < b[ end ] && b[ start ] < a[ end ];

/**
 * The item to move to in a grid, going by where the items are on the screen.
 *
 * @param {Object[]} rects           Each item's left, right, top and bottom.
 * @param {number}   index           The current item.
 * @param {string}   key             The key pressed.
 * @param {Object}   options         Options.
 * @param {boolean}  options.wraps   Whether the items are in rows that wrap,
 *                                   rather than in columns.
 * @param {boolean}  options.isRTL   Whether rows are read from right to left.
 * @return {number|null} The new item, or null if there isn't one.
 */
export const getNextInGrid = (
	rects,
	index,
	key,
	{ wraps = false, isRTL = false } = {}
) => {
	const last = rects.length - 1;
	const current = rects[ index ];
	const isHorizontal = key === 'ArrowLeft' || key === 'ArrowRight';

	if ( key === 'Home' ) {
		return 0;
	}
	if ( key === 'End' ) {
		return last;
	}
	if ( ! isHorizontal && key !== 'ArrowUp' && key !== 'ArrowDown' ) {
		return null;
	}
	if ( wraps && isHorizontal ) {
		const next = index + ( isForwards( key, isRTL ) ? 1 : -1 );
		return rects[ next ] ? next : null;
	}

	const [ start, end ] = isHorizontal
		? [ 'left', 'right' ]
		: [ 'top', 'bottom' ];
	const [ crossStart, crossEnd ] = isHorizontal
		? [ 'top', 'bottom' ]
		: [ 'left', 'right' ];
	const isAfter = key === 'ArrowRight' || key === 'ArrowDown';

	let nearest = null;
	let nearestDistance = Infinity;
	rects.forEach( ( rect, place ) => {
		const distance = isAfter
			? rect[ start ] - current[ end ]
			: current[ start ] - rect[ end ];
		// Neighbours can overlap by a fraction of a pixel.
		if (
			place !== index &&
			distance > -1 &&
			distance < nearestDistance &&
			overlaps( rect, current, crossStart, crossEnd )
		) {
			nearest = place;
			nearestDistance = distance;
		}
	} );

	// The last row can be too short to have an item below this one.
	if (
		nearest === null &&
		wraps &&
		key === 'ArrowDown' &&
		rects[ last ].top >= current.bottom - 1
	) {
		return last;
	}
	return nearest;
};

/**
 * The chapter to move to on a book's chapter slider.
 *
 * @param {number} chapter  The current chapter.
 * @param {number} chapters How many chapters the book has.
 * @param {string} key      The key pressed.
 * @return {number|null} The new chapter, or null if the key isn't for this.
 */
export const getNextChapterNumber = ( chapter, chapters, key ) => {
	const next = {
		ArrowLeft: chapter - 1,
		ArrowRight: chapter + 1,
		PageUp: chapter - 10,
		PageDown: chapter + 10,
		Home: 1,
		End: chapters,
	}[ key ];
	return next === undefined ? null : clamp( next, 1, chapters );
};

/**
 * The item to move to in a list.
 *
 * @param {number} index  The current item.
 * @param {number} length How many items there are.
 * @param {string} key    The key pressed.
 * @return {number|null} The new item, or null if there isn't one.
 */
export const getNextInList = ( index, length, key ) => {
	const next = {
		ArrowUp: index - 1,
		ArrowDown: index + 1,
		Home: 0,
		End: length - 1,
	}[ key ];
	return next >= 0 && next < length ? next : null;
};
