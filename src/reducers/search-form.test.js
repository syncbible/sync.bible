import { test } from 'node:test';
import assert from 'node:assert/strict';
import searchForm from './search-form.js';

test( 'the search form matches whole words by default', () => {
	assert.equal( searchForm( undefined, { type: 'INIT' } ).strict, true );
} );

test( 'whole word matching can be turned off, until the form is reset', () => {
	const off = searchForm( undefined, {
		type: 'UPDATE_SEARCH_FORM',
		name: 'strict',
		value: false,
	} );
	assert.equal( off.strict, false );
	assert.equal( searchForm( off, { type: 'CLEAR_SEARCH' } ).strict, true );
} );
