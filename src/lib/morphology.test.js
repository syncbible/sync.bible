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
