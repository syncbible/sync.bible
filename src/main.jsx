import './polyfills.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { preloadCrossReferencesWhenIdle } from './lib/load-cross-references';

// The built files have a hash in their names, and a deploy removes the old
// ones. A tab still running the previous version then can't load a part it
// hasn't loaded yet (a tray, a translation...), so reload into the new version.
// If that happens again within a minute, show the error instead of looping,
// for example when offline.
window.addEventListener( 'vite:preloadError', ( event ) => {
	try {
		const last = Number(
			sessionStorage.getItem( 'reloadedForNewVersion' )
		);
		if ( Date.now() - last < 60000 ) {
			return;
		}
		sessionStorage.setItem( 'reloadedForNewVersion', String( Date.now() ) );
	} catch {
		return; // No sessionStorage, so we can't tell if we're looping.
	}
	event.preventDefault();
	window.location.reload();
} );

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<App />
	</StrictMode>
);

window.addEventListener( 'load', preloadCrossReferencesWhenIdle );
