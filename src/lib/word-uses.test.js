import { test } from 'node:test';
import assert from 'node:assert/strict';

import { nextStepForUses } from './word-uses.js';

const loaded = { John: [ [ [ [ 'ηγαπησεν', 'G25' ] ] ] ] };

test( 'nextStepForUses does nothing once the results are in', () => {
	assert.equal(
		nextStepForUses( { results: [], versionData: loaded, count: 143 } ),
		null
	);
} );

test( 'nextStepForUses does nothing for words used 1000 times or more', () => {
	assert.equal(
		nextStepForUses( { versionData: loaded, count: 1000 } ),
		null
	);
} );

test( 'nextStepForUses waits until the number of uses is known', () => {
	assert.equal( nextStepForUses( { versionData: loaded } ), null );
} );

test( 'nextStepForUses fetches the version when it has not been loaded', () => {
	assert.equal(
		nextStepForUses( { versionData: undefined, count: 143 } ),
		'fetch'
	);
} );

test( 'nextStepForUses fetches the version while it is still loading', () => {
	// fetchData stores {} for a version it has asked for but not yet received.
	assert.equal( nextStepForUses( { versionData: {}, count: 143 } ), 'fetch' );
} );

test( 'nextStepForUses searches once the version is loaded', () => {
	assert.equal(
		nextStepForUses( { versionData: loaded, count: 143 } ),
		'search'
	);
} );
