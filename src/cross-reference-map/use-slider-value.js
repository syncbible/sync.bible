// External
import { useEffect, useRef, useState } from 'react';

// How long a slider waits, once it stops moving, before its value is used, in
// milliseconds.
const DELAY = 300;

/**
 * A slider's value that shows each step as it moves, but is only used once it
 * stops, so the page isn't redrawn at every step.
 *
 * @param {number}   value    The value in use.
 * @param {Function} onChange Takes the new value once the slider stops.
 * @param {*=}       owner    What the value is a setting of. If this changes
 *                            first, the value isn't used.
 * @return {Array} [ the value to show, a change handler for the slider ].
 */
export default function useSliderValue( value, onChange, owner ) {
	// Its value while it's moving, or null when the page has it.
	const [ moving, setMoving ] = useState( null );
	const timer = useRef();
	// The latest, as the page can change while the slider waits.
	const latestOnChange = useRef( onChange );
	useEffect( () => {
		latestOnChange.current = onChange;
	} );
	useEffect(
		() => () => {
			clearTimeout( timer.current );
			setMoving( null );
		},
		[ owner ]
	);
	const handleChange = ( event ) => {
		const next = Number( event.target.value );
		setMoving( next );
		clearTimeout( timer.current );
		timer.current = setTimeout( () => {
			latestOnChange.current( next );
			setMoving( null );
		}, DELAY );
	};
	return [ moving ?? value, handleChange ];
}
