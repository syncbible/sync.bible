// Where things go, for both one verse's links and the whole Bible's.

// External
import { useLayoutEffect, useState } from 'react';

// Internal
import { getBookSpans, VERSE_COUNT } from '../lib/cross-reference-map.js';

export const BOOKS = getBookSpans();
export const MARGIN = 16;
// Room below the books for their names, which are on their side.
const LABEL_SPACE = 170;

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
