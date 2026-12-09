import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import buildOutput from './scripts/vite-plugin-build-output.js';

const VENDOR =
	/node_modules\/(react|react-dom|scheduler|react-is|react-redux|redux|redux-thunk|redux-persist|reselect|use-sync-external-store|react-router|@remix-run|history|@lagunovsky)\//;

// https://vitejs.dev/config/
export default defineConfig( {
	build: {
		rollupOptions: {
			input: {
				main: resolve( import.meta.dirname, 'index.html' ),
				wordgrid: resolve( import.meta.dirname, 'wordgrid/index.html' ),
			},
			output: {
				entryFileNames: 'assets/[name].js', // Don't use hashing, instead rely on clearing the cache with the version name.
				chunkFileNames: 'assets/[name].js',
				assetFileNames: 'assets/[name].[ext]',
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
