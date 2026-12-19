import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MapPage from './map-page.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<MapPage />
	</StrictMode>
);
