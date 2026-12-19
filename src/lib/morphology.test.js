import { test } from 'node:test';
import assert from 'node:assert/strict';

import morphology from './morphology.js';

test( 'Strong’s grammar codes with a name are described', () => {
	assert.equal( morphology( 'TH8804', 'noLinks', 'H1254' ), 'Kal Preterite' );
} );

test( 'Strong’s grammar codes without a name are left undescribed', () => {
	assert.equal( morphology( 'TH8675', 'noLinks', 'H7760' ), '' );
	assert.equal( morphology( 'TG5656', 'noLinks', 'G1080' ), '' );
	assert.equal( morphology( 'TH8799', 'noLinks', '' ), 'Kal Future' );
	assert.equal( morphology( 'TH8692', 'noLinks', '' ), '' );
} );

test( 'Robinson codes are still described', () => {
	assert.equal(
		morphology( 'V-AAI', 'noLinks', 'G1080' ),
		'verb aorist active indicative'
	);
} );

test( 'each of several codes is described', () => {
	assert.equal(
		morphology( 'TG5656 V-AAI-3S', 'noLinks', 'G1080' ),
		'verb aorist active indicative third person singular'
	);
	assert.equal(
		morphology( 'T-NSM N-NSM', 'noLinks', 'G3588' ),
		'article nominative singular masculine; noun nominative singular masculine'
	);
	assert.equal(
		morphology( 'PREP D-ASN', 'noLinks', 'G1722' ),
		'preposition; demonstrative pronoun accusative singular neuter'
	);
	assert.equal(
		morphology( 'TH8804 TH8799', 'noLinks', 'H1254' ),
		'Kal Preterite; Kal Future'
	);
} );

test( 'Strong’s grammar codes are read with their module’s prefix', () => {
	assert.equal(
		morphology( 'V-AAI-3S strongsMorph:G5656', 'noLinks', 'G1080' ),
		'verb aorist active indicative third person singular'
	);
	assert.equal(
		morphology( 'strongMorph:TH8804', 'noLinks', 'H1254' ),
		'Kal Preterite'
	);
	assert.equal( morphology( 'strongMorph:TG5656', 'noLinks', 'G1080' ), '' );
} );
