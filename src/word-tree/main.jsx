import '../polyfills.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import WordTree from './word-tree.jsx';

createRoot( document.getElementById( 'root' ) ).render(
	<StrictMode>
		<WordTree />
	</StrictMode>
);
