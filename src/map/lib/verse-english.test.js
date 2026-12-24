import assert from 'node:assert/strict';
import test from 'node:test';

import { getVerseEnglish, shortenWordings } from './verse-english.js';

const john = [
	[ 'For', 'G1063', 'CONJ' ],
	[ 'God', 'G3588 G2316', 'T-NSM N-NSM' ],
	[ 'so', 'G3779', 'ADV' ],
	[ 'loved', 'G25', 'V-AAI-3S' ],
	[ 'the world', 'G3588 G2889', 'T-ASM N-ASM' ],
	[ ',' ],
	[ 'his', 'G846', 'P-GSM' ],
	[ 'Son', 'G3588 G5207', 'T-ASM N-ASM' ],
	[ 'in', 'G1519', 'PREP' ],
	[ 'him', 'G846', 'P-ASM' ],
	[ 'should', 'G622', 'V-2AMS-3S' ],
	[ 'not', 'G3361', 'PRT-N' ],
	[ 'perish', 'G622', 'V-2AMS-3S' ],
	[ '.' ],
];

test( 'finds what each word is translated as in the verse', () => {
	const english = getVerseEnglish( john );
	assert.deepEqual( english.G25, [ 'loved' ] );
	assert.deepEqual( english.G2889, [ 'world' ] );
	assert.deepEqual( english.G5207, [ 'Son' ] );
	assert.deepEqual( english.G1519, [ 'in' ] );
} );

test( 'has each different wording, in order', () => {
	assert.deepEqual( getVerseEnglish( john ).G846, [ 'his', 'him' ] );
	assert.deepEqual(
		getVerseEnglish( [
			[ 'light', 'H216' ],
			[ 'and there was light', 'H216' ],
		] ).H216,
		[ 'light' ]
	);
} );

test( 'leaves out helping words that are apart from the main one', () => {
	assert.deepEqual( getVerseEnglish( john ).G622, [ 'perish' ] );
} );

test( 'small words lose the capital from the start of a sentence', () => {
	assert.deepEqual( getVerseEnglish( john ).G1063, [ 'for' ] );
	const english = getVerseEnglish( [
		[ 'Jesus', 'G2424' ],
		[ 'wept', 'G1145' ],
		[ '.' ],
		[ 'Then', 'G3767' ],
		[ '.' ],
		[ 'God forbid', 'G1096' ],
	] );
	assert.deepEqual( english.G2424, [ 'Jesus' ] );
	assert.deepEqual( english.G3767, [ 'then' ] );
	assert.deepEqual( english.G1096, [ 'God forbid' ] );
} );

test( "has nothing for words the verse isn't tagged with", () => {
	const english = getVerseEnglish( [
		[ 'created', 'H853 H1254', 'TH8804' ],
		[ 'and', 'H853' ],
		[ 'The', 'H3068' ],
		[ 'Lord', 'dvnNm H3068' ],
		[ 'is', 'added' ],
	] );
	assert.deepEqual( english, { H1254: [ 'created' ], H3068: [ 'Lord' ] } );
	assert.deepEqual( getVerseEnglish( undefined ), {} );
} );

test( 'gives words translated together the whole phrase', () => {
	const english = getVerseEnglish( [ [ 'God forbid', 'G3361 G1096' ] ] );
	assert.deepEqual( english.G3361, [ 'God forbid' ] );
	assert.deepEqual( english.G1096, [ 'God forbid' ] );
} );

test( 'shortens translations that are too long for a label', () => {
	assert.equal( shortenWordings( [ 'his', 'him' ] ), 'his, him' );
	assert.equal(
		shortenWordings( [ 'passed through', 'not then they passed through' ] ),
		'passed through…'
	);
	assert.equal(
		shortenWordings( [ 'perform unto thee the part of a kinsman' ] ),
		'perform unto thee the…'
	);
} );
