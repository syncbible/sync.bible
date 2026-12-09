import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import buildOutput from './scripts/vite-plugin-build-output.js';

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
				// React and the other libraries the app needs on first load go
				// in assets/vendor.js, so main.js only holds our own code.
				manualChunks: ( id ) =>
					id.includes( 'node_modules' ) ? 'vendor' : undefined,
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
