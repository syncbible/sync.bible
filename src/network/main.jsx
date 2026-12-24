import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import NetworkPage from './network-page.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<NetworkPage />
	</StrictMode>
);
