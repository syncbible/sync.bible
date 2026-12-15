import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as references from './reference.js';

const { getAddressToRestore, getReferenceFromHash } = references;

const genesis = {
	book: 'Genesis',
	chapter: 5,
	verse: 1,
	endVerse: null,
	version: 'KJV',
};
const words = { version: 'KJV', word: 'H776 G26' };

test( 'an address without a verse is given the saved passage', () => {
	for ( const hash of [ '', '#', '#/' ] ) {
		assert.equal(
			getAddressToRestore( hash, [ genesis ] ),
			'/KJV/Genesis/5/1/',
			hash
		);
	}
} );

test( 'every saved column is restored', () => {
	const saved = [
		genesis,
		{ ...genesis, version: 'ESV', endVerse: 3 },
		words,
		{ version: 'KJV', word: '' },
	];
	assert.deepEqual(
		getReferenceFromHash( getAddressToRestore( '', saved ) ),
		saved
	);
} );

test( 'an address with a verse is left alone', () => {
	assert.equal(
		getAddressToRestore( '#/ESV/John/3/16/', [ genesis ] ),
		null
	);
} );

test( 'nothing is restored without a saved passage', () => {
	assert.equal( getAddressToRestore( '', [] ), null );
	// A saved address that couldn't be read.
	assert.equal( getAddressToRestore( '', [ null ] ), null );
} );
