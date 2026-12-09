import { test } from 'node:test';
import assert from 'node:assert/strict';
import bible from './bible.js';

// Codes are the version's usual abbreviation where it has one, otherwise a
// short code made up for it: two or three capitals, digits allowed after the
// first letter (e.g. B21, T4T).
test( 'every version has a short code', () => {
	Object.entries( bible.Data.supportedVersions ).forEach(
		( [ version, { code } ] ) => {
			assert.match( code ?? '', /^[A-Z][A-Z0-9]{1,2}$/, version );
		}
	);
} );
