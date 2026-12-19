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

// byzparsed was renamed Byz when it was converted from CrossWire's Byz module.
test( 'links to a renamed version open it under its new name', () => {
	assert.deepEqual(
		getReferenceFromHash( '#/byzparsed/Matthew/23/13/&/byzparsed/G2808' ),
		[
			{
				book: 'Matthew',
				chapter: 23,
				verse: 13,
				endVerse: null,
				version: 'Byz',
			},
			{ version: 'Byz', word: 'G2808' },
		]
	);
} );

test( 'a saved column in a renamed version is restored under its new name', () => {
	const saved = [ { ...genesis, book: 'Matthew', version: 'byzparsed' } ];
	assert.equal(
		getReferenceFromHash( getAddressToRestore( '', saved ) )[ 0 ].version,
		'Byz'
	);
} );
