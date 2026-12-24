// Where things go, for both one verse's links and the whole Bible's.

// External
import { useLayoutEffect, useState } from 'react';

// Internal
import {
	chooseLabels,
	getBookSpans,
	VERSE_COUNT,
} from '../lib/cross-reference-map.js';

const BOOKS = getBookSpans();
export const MARGIN = 16;
// Room below the books for their names, which are on their side.
const LABEL_SPACE = 170;
// The same for a circle, all the way around. Less on a phone.
const CIRCLE_LABEL_SPACE = 150;
const SMALL_CIRCLE_LABEL_SPACE = 105;
const SMALL_WIDTH = 500;
const LEAST_RADIUS = 40;

/** The size of an element, or null until it's known. */
export const useSize = ( ref ) => {
	const [ size, setSize ] = useState( null );
	useLayoutEffect( () => {
		const element = ref.current;
		const measure = () =>
			setSize( {
				width: element.clientWidth,
				height: element.clientHeight,
			} );
		measure();
		const observer = new ResizeObserver( measure );
		observer.observe( element );
		return () => observer.disconnect();
	}, [ ref ] );
	return size;
};

// About half the width of a letter in a circle's name.
const HALF_LETTER = 4.2;

/**
 * @param {number} x     Where the middle of a circle's name would be.
 * @param {string} name
 * @param {number} width The picture's.
 * @return {number} The same, or as near as keeps the name within the picture.
 */
export const keepNameWithin = ( x, name, width ) => {
	const half = Math.min( name.length * HALF_LETTER, width / 2 );
	return Math.max( half, Math.min( x, width - half ) );
};

/**
 * @param {Object} size     The map's width and height.
 * @param {number} leastTop The least room above the line of books.
 * @return {Object} { line, toX }: how far down the line of books is, and how
 *                  far across a place in the Bible is.
 */
export const getScale = ( size, leastTop ) => {
	const width = Math.max( size.width - MARGIN * 2, 0 );
	return {
		line: Math.max( size.height - LABEL_SPACE, leastTop ),
		toX: ( place ) => MARGIN + ( place / VERSE_COUNT ) * width,
	};
};

/**
 * @param {Object} size The map's width and height.
 * @return {Object} { x, y, radius, isSmall }: the circle that fits.
 */
export const getCircle = ( { width, height } ) => {
	const isSmall = Math.min( width, height ) < SMALL_WIDTH;
	return {
		x: width / 2,
		y: height / 2,
		radius: Math.max(
			Math.min( width, height ) / 2 -
				( isSmall ? SMALL_CIRCLE_LABEL_SPACE : CIRCLE_LABEL_SPACE ),
			LEAST_RADIUS
		),
		isSmall,
	};
};

/**
 * @param {?Array}  positions Where each link goes, or nothing to label every
 *                            book.
 * @param {?Array}  own       The positions of the verses, if it's for some.
 * @param {Function} toMark   Where a place in the Bible is along the labels.
 * @param {number}  room      The length there is for labels.
 * @param {number}  gap       The least length between labels.
 * @return {Object} { books, labels }. Each book has its links, the number to
 *                  it, and isOwn, whether any of the verses are in it. The labels also
 *                  have x, the middle of the book, and labelX.
 */
export const getBooks = ( positions, own, toMark, room, gap, reach ) => {
	const books = BOOKS.map( ( span ) => {
		const isWithin = ( position ) =>
			position >= span.start && position < span.end;
		return {
			...span,
			links: positions?.filter( isWithin ).length,
			isOwn: Boolean( own?.some( isWithin ) ),
		};
	} );
	const labels = chooseLabels(
		books
			.filter( ( { links, isOwn } ) => ! positions || links || isOwn )
			.map( ( book ) => ( {
				...book,
				x: toMark( ( book.start + book.end ) / 2 ),
				// The verses' own books come first. Without links to count, it's
				// the longest books.
				count:
					( book.links ?? book.end - book.start ) +
					( book.isOwn ? VERSE_COUNT : 0 ),
			} ) ),
		room,
		gap,
		reach
	);
	return { books, labels };
};
