import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getOriginalParts, getTranslationParts } from './verse-parts.js';

const write = ( parts ) =>
	parts
		.map( ( { text, hasSpace } ) => ( hasSpace ? ' ' : '' ) + text )
		.join( '' );

test( 'a Greek verse is written out in order, each word with its number', () => {
	const parts = getOriginalParts( [
		[ 'ουτως', 'G3779', 'ADV' ],
		[ 'γαρ', 'G1063', 'CONJ' ],
		[ 'ο', 'G3588', 'T-NSM' ],
	] );
	assert.equal( write( parts ), 'ουτως γαρ ο' );
	assert.deepEqual(
		parts.map( ( { strongs } ) => strongs ),
		[ 'G3779', 'G1063', 'G3588' ]
	);
} );

test( "a Hebrew word is written whole, with its main part's number", () => {
	const parts = getOriginalParts( [
		[ 'ב/ראשית', 'Hb/H7225', 'HR/Ncfsa' ],
		[ 'ברא', 'H1254', 'HVqp3ms' ],
		// Only a prefix and an ending, which aren't on the map.
		[ 'ל/ו', 'Hl', 'HR/Sp3ms' ],
	] );
	assert.equal( write( parts ), 'בראשית ברא לו' );
	assert.deepEqual(
		parts.map( ( { strongs } ) => strongs ),
		[ 'H7225', 'H1254', null ]
	);
} );

test( 'a translation is spaced around its punctuation', () => {
	const parts = getTranslationParts( [
		[ 'loved', 'G25' ],
		[ 'the world', 'G3588 G2889' ],
		[ ',' ],
		[ 'that', 'G5620' ],
		[ 'are', 'added' ],
		[ '.' ],
	] );
	assert.equal( write( parts ), 'loved the world, that are.' );
	// Not the article's, nor what isn't a number.
	assert.deepEqual(
		parts.map( ( { strongs } ) => strongs ),
		[ 'G25', 'G2889', null, 'G5620', null, null ]
	);
} );

test( "a phrase for several words has the first one's number", () => {
	const [ part ] = getTranslationParts( [ [ 'slew', 'G1 G2' ] ] );
	assert.equal( part.strongs, 'G1' );
} );

test( "a verse that isn't in a Bible has no parts", () => {
	assert.deepEqual( getOriginalParts( [] ), [] );
	assert.deepEqual( getOriginalParts( undefined ), [] );
	assert.deepEqual( getTranslationParts( undefined ), [] );
} );
