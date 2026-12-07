import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { fetchDataAsync } from '../actions';

/**
 * Make sure the given data files (from public/data) are loaded, while
 * `enabled` is true. The cross references, dictionary and lemmas aren't
 * loaded at startup any more (see root.jsx), so anything that needs them
 * asks for them here.
 *
 * @param {string[]} keys    Data file names, e.g. [ 'strongsDictionary' ].
 * @param {boolean}  enabled Only load while this is true, e.g. a panel is open.
 */
export function useDataFiles( keys, enabled = true ) {
	const dispatch = useDispatch();
	const missing = useSelector( ( state ) =>
		enabled ? keys.filter( ( key ) => ! state.data[ key ] ).join( ',' ) : ''
	);

	useEffect( () => {
		if ( missing ) {
			missing
				.split( ',' )
				.forEach( ( key ) => dispatch( fetchDataAsync( key ) ) );
		}
	}, [ missing, dispatch ] );
}
