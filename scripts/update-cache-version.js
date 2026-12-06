import { execSync } from 'child_process';
import { readFileSync, writeFileSync } from 'fs';

// Read version from manifest.json
const manifest = JSON.parse(readFileSync('./public/manifest.json', 'utf8'));
const manualVersion = manifest.version;

// Get git commit hash (short version)
let cacheVersion;
try {
	const gitHash = execSync('git rev-parse --short HEAD').toString().trim();
	cacheVersion = `sync.bible.${ manualVersion }.${ gitHash }`;
} catch (error) {
	// Fallback to timestamp if not in git repo
	cacheVersion = `sync.bible.${ manualVersion }.${ Date.now() }`;
}

// Data cache version: only changes when the Bibles or data files change, so
// users keep their downloaded Bibles across ordinary deploys.
let dataCacheVersion;
try {
	const bibles = execSync('git rev-parse --short HEAD:public/bibles').toString().trim();
	const data = execSync('git rev-parse --short HEAD:public/data').toString().trim();
	dataCacheVersion = `sync.bible.data.${ bibles }.${ data }`;
} catch (error) {
	// Fallback to the app version if not in git repo
	dataCacheVersion = `sync.bible.data.${ cacheVersion }`;
}

console.log(`Updating cache version to: ${ cacheVersion }`);
console.log(`Updating data cache version to: ${ dataCacheVersion }`);

// Update service worker
const swPath = './public/sw.js';
let swContent = readFileSync(swPath, 'utf8');
swContent = swContent.replace(
	/const CACHE_VERSION = ['"][^'"]*['"];/,
	`const CACHE_VERSION = '${ cacheVersion }';`
);
swContent = swContent.replace(
	/const DATA_CACHE_VERSION = ['"][^'"]*['"];/,
	`const DATA_CACHE_VERSION = '${ dataCacheVersion }';`
);
writeFileSync(swPath, swContent);

// Update actions file
const actionsPath = './src/actions/index.js';
let actionsContent = readFileSync(actionsPath, 'utf8');
actionsContent = actionsContent.replace(
	/const dataCacheKey = ['"][^'"]*['"];/,
	`const dataCacheKey = '${ dataCacheVersion }';`
);
writeFileSync(actionsPath, actionsContent);

console.log('✓ Cache version updated successfully');
