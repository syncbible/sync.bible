// Words just removed from columns' word lists, keyed by column. The reference
// boxes show these at once, while the slower update of the lists follows.
import { useSyncExternalStore } from 'react';

let pendingWords = {};
const listeners = new Set();

const subscribe = ( listener ) => {
	listeners.add( listener );
	return () => listeners.delete( listener );
};

// Sets the words to show for each of `columns`, or clears them with null.
export const setPendingWords = ( columns, words ) => {
	pendingWords = { ...pendingWords };
	columns.forEach( ( column ) => {
		if ( words === null ) {
			delete pendingWords[ column ];
		} else {
			pendingWords[ column ] = words;
		}
	} );
	listeners.forEach( ( listener ) => listener() );
};

export const usePendingWords = ( column ) =>
	useSyncExternalStore( subscribe, () => pendingWords[ column ] ?? null );
