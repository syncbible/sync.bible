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

test( 'a renamed version in the URL is selected under its new name', () => {
	const newState = settings(
		state,
		locationChanged( '/KJV/Matthew/1/1/&/byzparsed/Matthew/1/1/' )
	);
	assert.deepEqual( newState.versions, [ 'KJV', 'ESV', 'Byz' ] );
} );

test( 'a URL with no reference leaves the versions alone', () => {
	assert.equal( settings( state, locationChanged( '/' ) ), state );
	assert.equal( settings( state, locationChanged( undefined ) ), state );
} );

test( 'going back from a harmony to synced columns turns harmony off', () => {
	const newState = settings(
		{ ...state, inSync: 'harmonised' },
		locationChanged( '/KJV/Matthew/5/3/&/ESV/Matthew/5/3/' )
	);
	assert.equal( newState.inSync, true );
} );

test( 'going back from a harmony to un-synced columns turns harmony off', () => {
	const newState = settings(
		{ ...state, inSync: 'harmonised' },
		locationChanged( '/KJV/Matthew/5/3/&/ESV/Genesis/1/1/' )
	);
	assert.equal( newState.inSync, false );
} );

test( 'going forward into a harmony turns harmony on', () => {
	const newState = settings(
		{ ...state, inSync: true },
		locationChanged( '/KJV/Harmony/1/1/&/ESV/Harmony/1/1/' )
	);
	assert.equal( newState.inSync, 'harmonised' );
} );

test( 'showing words from a harmony keeps harmony on', () => {
	const newState = settings(
		{ ...state, inSync: 'harmonised' },
		locationChanged( '/KJV/G26/&/ESV/G26/' )
	);
	assert.equal( newState.inSync, 'harmonised' );
} );

test( 'moving around un-synced columns leaves them un-synced', () => {
	const newState = settings(
		{ ...state, inSync: false },
		locationChanged( '/KJV/Matthew/5/3/&/ESV/Matthew/5/3/' )
	);
	assert.equal( newState.inSync, false );
} );

test( 'combined panels show references in more than one panel by default', () => {
	assert.equal(
		settings( undefined, { type: 'INIT' } ).combineReferences,
		'overlap'
	);
} );

test( 'combined panels can be set to show all references', () => {
	const newState = settings( undefined, {
		type: 'SETTINGS_CHANGE',
		combineReferences: 'all',
	} );
	assert.equal( newState.combineReferences, 'all' );
} );
