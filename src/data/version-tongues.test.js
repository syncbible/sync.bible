import { test } from 'node:test';
import assert from 'node:assert/strict';
import bible from './bible.js';

// The version picker lists versions by tongue, so one whose tongue isn't in
// the list can't be chosen.
test( "every version's tongue is in the list of tongues", () => {
	const unlisted = Object.entries( bible.Data.supportedVersions )
		.filter(
			( [ , { tongue } ] ) => ! Object.hasOwn( bible.Data.tongues, tongue )
		)
		.map( ( [ version, { tongue } ] ) => `${ version }: ${ tongue }` );
	assert.deepEqual( unlisted, [] );
} );
