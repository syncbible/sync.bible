import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import serviceWorker from './scripts/vite-plugin-service-worker.js';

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
			},
		},
	},
	plugins: [ react(), serviceWorker() ],
	css: {
		modules: {
			localsConvention: 'camelCaseOnly',
		},
	},
	server: {
		port: 7777,
	},
} );
