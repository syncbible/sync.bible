import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	endsWithOpeningPunctuation,
	needsSpaceBefore,
	startsWithPunctuation,
} from './punctuation.js';

test( 'startsWithPunctuation attaches punctuation to the word before', () => {
	for ( const word of [ '.', ',', ';', ':', '?', '!', ')', '.”', '…' ] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation attaches closing quotes, brackets and ’s', () => {
	for ( const word of [ '’s', '’', '”', '»', ']', '}', '›' ] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation attaches punctuation in other scripts', () => {
	// Chinese, Arabic, Devanagari, Myanmar, Hebrew sof pasuq, Greek ano teleia
	for ( const word of [
		'，',
		'。',
		'、',
		'」',
		'،',
		'؟',
		'।',
		'။',
		'׃',
		'·',
	] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation attaches hyphens and the Hebrew maqaf', () => {
	for ( const word of [ '-heap', '‑a', '־אַמְנ֥וֹן' ] ) {
		assert.equal( startsWithPunctuation( word ), true, word );
	}
} );

test( 'startsWithPunctuation keeps a space before words and ambiguous marks', () => {
	for ( const word of [
		'Lord',
		'“The',
		'‘Go',
		'(For',
		'«Dieu',
		'„Gott',
		'¿Qué',
		"'s",
		'"',
		'*',
		'/',
		'†',
		'¶',
		'—',
		'⸀δὲ',
		'',
	] ) {
		assert.equal( startsWithPunctuation( word ), false, word );
	}
} );

test( 'endsWithOpeningPunctuation only counts punctuation on its own or after a space', () => {
	for ( const word of [
		'(',
		'“',
		'‘',
		'«',
		'¿',
		'thither (',
		'said, “',
		'בַּֽ־',
		'说：「',
		'word(',
	] ) {
		assert.equal( endsWithOpeningPunctuation( word ), true, word );
	}
	// A German closing “ belongs to the word before it.
	for ( const word of [ 'Gott.“', 'word', 'end.”' ] ) {
		assert.equal( endsWithOpeningPunctuation( word ), false, word );
	}
} );

test( 'needsSpaceBefore', () => {
	assert.equal( needsSpaceBefore( 'Passover', 'the LORD’s' ), true );
	assert.equal( needsSpaceBefore( '’s', 'the LORD' ), false );
	assert.equal( needsSpaceBefore( 'Is', 'thither (' ), false );
	assert.equal( needsSpaceBefore( 'Und', 'Gott.“' ), true );
	assert.equal( needsSpaceBefore( '，', '起初' ), false );
	assert.equal( needsSpaceBefore( 'Word', '' ), false );
} );

test( 'needsSpaceBefore closes up a dash attached to the word before', () => {
	assert.equal( needsSpaceBefore( 'that', 'the earth—' ), false );
	assert.equal( needsSpaceBefore( 'that', 'the earth —' ), true );
	assert.equal( needsSpaceBefore( 'and', '—' ), true );
} );

test( 'needsSpaceBefore joins Chinese and Japanese words', () => {
	assert.equal( needsSpaceBefore( '创造', '起初，神', 'ChiUns' ), false );
	assert.equal( needsSpaceBefore( '要有', '说：「', 'ChiUns' ), false );
	assert.equal( needsSpaceBefore( 'ユダヤ', '旅人――', 'JapBungo' ), false );
	assert.equal( needsSpaceBefore( 'ユダヤ', '旅人', 'JapBungo' ), false );
	// The Chinese Union Version's honorific space before 神
	assert.equal( needsSpaceBefore( '神', '起初，', 'ChiUns' ), true );
	assert.equal( needsSpaceBefore( '神', 'は', 'JapKougo' ), false );
	// Latin text next to Chinese keeps its space
	assert.equal( needsSpaceBefore( 'Jesus', '耶稣', 'ChiUns' ), true );
} );

test( 'Greek apparatus signs and quotes that open', () => {
	assert.equal( needsSpaceBefore( '⸋ὁ', 'Δαυὶδ δὲ' ), true );
	assert.equal( needsSpaceBefore( 'κυρίου', 'ὑπὸ ⸋τοῦ⸌' ), true );
	assert.equal( needsSpaceBefore( '⸌', 'τοῦ' ), false );
	assert.equal( needsSpaceBefore( 'προφήτην', 'ἐξήλθατε ⸂' ), false );
	assert.equal( needsSpaceBefore( '’Dzi', 'der.' ), true );
	assert.equal( needsSpaceBefore( '’s', 'the LORD' ), false );
} );

test( 'numbered apparatus signs open the next word; ⸆ stands alone', () => {
	assert.equal( needsSpaceBefore( '⸆', 'Πᾶν' ), true );
	assert.equal( needsSpaceBefore( 'δένδρον', 'Πᾶν ⸆' ), true );
	assert.equal( needsSpaceBefore( 'τὸ', 'εἶδεν ⸂2' ), false );
} );
