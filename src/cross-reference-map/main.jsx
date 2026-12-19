import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CrossReferenceMap from './cross-reference-map.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<CrossReferenceMap />
	</StrictMode>
);
