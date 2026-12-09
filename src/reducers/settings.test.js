import { test } from 'node:test';
import assert from 'node:assert/strict';

import settings from './settings.js';

const locationChanged = ( pathname ) => ( {
	type: '@@router/ON_LOCATION_CHANGED',
	payload: { location: { pathname } },
} );

const state = { versions: [ 'KJV', 'ESV' ] };

test( 'a version in the URL that is not selected gets selected', () => {
	const newState = settings(
		state,
		locationChanged( '/KJV/Genesis/10/1/&/engerv2006eb/Genesis/10/1/' )
	);
	assert.deepEqual( newState.versions, [ 'KJV', 'ESV', 'engerv2006eb' ] );
} );

test( 'versions in the URL that are already selected are not added again', () => {
	const newState = settings(
		state,
		locationChanged( '/KJV/Genesis/10/1/&/ESV/Genesis/10/1/' )
	);
	assert.equal( newState, state );
} );

test( 'a version in the URL that does not exist is not selected', () => {
	const newState = settings(
		state,
		locationChanged( '/KJV/Genesis/10/1/&/notaversion/Genesis/10/1/' )
	);
	assert.equal( newState, state );
} );

test( 'a URL with no reference leaves the versions alone', () => {
	assert.equal( settings( state, locationChanged( '/' ) ), state );
	assert.equal( settings( state, locationChanged( undefined ) ), state );
} );
