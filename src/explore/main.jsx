import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import ExplorePage from './explore-page.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<ExplorePage />
	</StrictMode>
);
