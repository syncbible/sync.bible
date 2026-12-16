import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import buildOutput from './scripts/vite-plugin-build-output.js';

const VENDOR =
	/node_modules\/(react|react-dom|scheduler|react-is|react-redux|redux|redux-thunk|redux-persist|reselect|use-sync-external-store|react-router|@remix-run|history|@lagunovsky)\//;

// https://vitejs.dev/config/
export default defineConfig( {
	build: {
		// Older phones: iOS 12 and Android Chrome 64 onwards. Anything older
		// can't run the app's JavaScript modules at all. Newer syntax is
		// rewritten for these; missing functions are added by src/polyfills.js.
		target: [ 'es2017', 'safari12', 'chrome64', 'firefox68', 'edge79' ],
		cssTarget: [ 'safari12', 'chrome64', 'firefox68', 'edge79' ],
		rollupOptions: {
			input: {
				main: resolve( import.meta.dirname, 'index.html' ),
				wordgrid: resolve( import.meta.dirname, 'wordgrid/index.html' ),
				wordtree: resolve( import.meta.dirname, 'wordtree/index.html' ),
			},
			output: {
				// Hashed names, so a tab running an old version never gets a
				// newer file under the same name. The service worker's list
				// of files to cache is filled in by the build-output plugin,
				// and src/main.jsx reloads a tab whose old files are gone.
				entryFileNames: 'assets/[name]-[hash].js',
				chunkFileNames: 'assets/[name]-[hash].js',
				assetFileNames: 'assets/[name]-[hash][extname]',
				// React, Redux and the router go in assets/vendor.js, to keep
				// main.js smaller. Only these: other libraries are left where
				// Rollup puts them, so the word grid page (which doesn't use
				// React) doesn't have to download this file.
				manualChunks: ( id ) =>
					VENDOR.test( id ) ? 'vendor' : undefined,
			},
		},
	},
	plugins: [ react(), buildOutput() ],
	css: {
		modules: {
			localsConvention: 'camelCaseOnly',
		},
	},
	server: {
		port: 7777,
	},
} );
