import assert from 'node:assert/strict';
import test from 'node:test';

import { getEnglishWords } from './build-english-words.js';

const books = ( ...verses ) => ( { John: [ verses ] } );

test( "uses a word's most common wording, without the small words around it", () => {
	const words = getEnglishWords(
		books(
			[
				[ 'Thou shalt love', 'G25' ],
				[ 'the world', 'G3588 G2889' ],
			],
			[
				[ 'Love', 'G25' ],
				[ 'of the world', 'G2889' ],
			],
			[
				[ 'loved', 'G25' ],
				[ 'adorning', 'G2889' ],
			]
		)
	);
	assert.equal( words.G25, 'love' );
	assert.equal( words.G2889, 'world' );
} );

test( 'keeps small words when there are no others', () => {
	const words = getEnglishWords(
		books( [
			[ 'unto him', 'G846' ],
			[ 'him', 'G846' ],
			[ 'Him', 'G846' ],
			[ 'But', 'G235' ],
			[ 'but', 'G235' ],
		] ),
		{ G235: { kjv_def: 'and, but' } }
	);
	assert.equal( words.G846, 'him' );
	assert.equal( words.G235, 'but' );
} );

test( 'keeps the capitals of names', () => {
	const words = getEnglishWords(
		books( [
			[ 'And God', 'G2316' ],
			[ 'of God', 'G3588 G2316' ],
			[ 'only begotten', 'G3439' ],
		] )
	);
	assert.equal( words.G2316, 'God' );
	assert.equal( words.G3439, 'only begotten' );
} );

test( "doesn't take the words of another number for a word's own", () => {
	const words = getEnglishWords(
		books( [
			[ 'created', 'H853 H1254' ],
			[ 'God', 'G3588 G2316' ],
		] )
	);
	assert.equal( words.H1254, 'created' );
	assert.equal( words.G3588, 'the' );
	assert.equal( words.H853, undefined );
} );

test( "uses the dictionary for words that aren't in the text", () => {
	const words = getEnglishWords( books( [] ), {
		H1: { kjv_def: '[idiom] (very) great, judges.' },
		H2: { kjv_def: '(as such unrepresented in English).' },
		H853: { kjv_def: 'self' },
	} );
	assert.equal( words.H1, 'great' );
	assert.equal( words.H2, undefined );
	assert.equal( words.H853, undefined );
} );

test( 'only names have capitals, however often a word starts a sentence', () => {
	const words = getEnglishWords(
		books( [
			[ 'For', 'G1063' ],
			[ 'Jesus', 'G2424' ],
		] ),
		{ G1063: { kjv_def: 'and, because, for' }, G2424: { kjv_def: 'Jesus' } }
	);
	assert.equal( words.G1063, 'for' );
	assert.equal( words.G2424, 'Jesus' );
} );

test( 'uses the dictionary when the text only has long phrases', () => {
	const words = getEnglishWords(
		books( [ [ 'giving themselves over to fornication', 'G1608' ] ] ),
		{ G1608: { kjv_def: 'give self over to fornication' } }
	);
	assert.equal( words.G1608, 'give self over to fornication' );
} );
