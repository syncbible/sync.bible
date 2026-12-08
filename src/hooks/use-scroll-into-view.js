import { useEffect, useRef } from 'react';

/**
 * Scrolls an element into view when it becomes visible
 *
 * Only when it changes to visible (or first appears visible), not every time
 * the effect runs: closed panels are hidden with React's <Activity>, which
 * re-runs effects when the panel is shown again, and reopening a panel
 * shouldn't scroll to its open items.
 *
 * @param {Object}  ref       - React ref to the element to scroll
 * @param {boolean} isVisible - Whether the element is visible
 */
export const useScrollIntoView = ( ref, isVisible ) => {
	const wasVisible = useRef( false );
	useEffect( () => {
		if ( isVisible && ! wasVisible.current && ref.current ) {
			ref.current.scrollIntoView( {
				behavior: 'smooth',
				block: 'start',
			} );
		}
		wasVisible.current = isVisible;
	}, [ isVisible, ref ] );
};
