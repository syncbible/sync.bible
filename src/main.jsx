import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { preloadCrossReferencesWhenIdle } from './lib/load-cross-references';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<App />
	</StrictMode>
);

window.addEventListener( 'load', preloadCrossReferencesWhenIdle );
