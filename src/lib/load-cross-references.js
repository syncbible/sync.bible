// The cross reference lookup table (src/data/reference-array.js) is large, so
// it's split out of the main script and loaded when it's first needed, or in
// the background once the page has finished loading.
let crossReferencesPromise;

export function loadCrossReferences() {
	if ( ! crossReferencesPromise ) {
		crossReferencesPromise = import( './cross-references' );
	}
	return crossReferencesPromise;
}

export function preloadCrossReferencesWhenIdle() {
	const preload = () => loadCrossReferences().catch( () => {} );
	if ( typeof window.requestIdleCallback === 'function' ) {
		window.requestIdleCallback( preload, { timeout: 10000 } );
	} else {
		setTimeout( preload, 3000 );
	}
}
