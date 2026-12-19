import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import bible from './bible.js';

const folder = new URL( '../../public/bibles/', import.meta.url );
// The Bibles aren't checked out on GitHub, where these tests are skipped.
const skip = ! existsSync( folder ) && 'public/bibles is not checked out';
// Compare with the names in the folder, as capitals matter on the live site
// but not to existsSync on a Mac.
const files = new Set( skip ? [] : readdirSync( folder ) );
const versions = Object.keys( bible.Data.supportedVersions );

test( 'every version has a file', { skip }, () => {
	const missing = versions.filter(
		( version ) => ! files.has( `${ version }.json` )
	);
	assert.deepEqual( missing, [] );
} );

test( "versions marked as having Strong's numbers have them", { skip }, () => {
	const withoutStrongs = versions.filter(
		( version ) =>
			bible.Data.supportedVersions[ version ].strongs &&
			files.has( `${ version }.json` ) &&
			! /"[GH]\d+[" ]/.test(
				readFileSync( new URL( `${ version }.json`, folder ), 'utf8' )
			)
	);
	assert.deepEqual( withoutStrongs, [] );
} );
