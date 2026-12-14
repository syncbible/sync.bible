/**
 * Lets a link that acts as a button (role="button") be pressed with Enter or
 * Space, like a real button.
 *
 * @param {Function} handler The link's click handler.
 * @return {Function} A keydown handler.
 */
export default function activateOnKey( handler ) {
	return ( event ) => {
		if ( event.key === 'Enter' || event.key === ' ' ) {
			event.preventDefault();
			handler( event );
		}
	};
}
