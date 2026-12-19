import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import VerseMap from './verse-map.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<VerseMap />
	</StrictMode>
);
