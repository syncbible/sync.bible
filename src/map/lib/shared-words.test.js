import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getReferencePosition } from '../../lib/cross-references.js';
import { indexWordVerses } from './shared-words.js';

const verse = ( book, chapter, number ) => ( {
	book,
	chapter,
	verse: number,
} );
const at = ( book, chapter, number ) =>
	getReferencePosition( verse( book, chapter, number ) );

// A few verses as original.json has them: [ text, lemma, morphology ].
const text = {
	Genesis: [
		[
			[
				[ 'ב/ראשית', 'Hb/H7225', 'HR/Ncfsa' ],
				[ 'ברא', 'H1254', 'HVqp3ms' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
			],
			[ [ 'ו/ה/ארץ', 'Hc/Hd/H776', 'HC/Td/Ncbsa' ] ],
			// Two of Genesis 1:1's words, and God twice.
			[
				[ 'ברא', 'H1254', 'HVqp3ms' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
				[ 'אלהים', 'H430', 'HNcmpa' ],
			],
		],
	],
	John: [
		[ [ [ 'λογος', 'G3056', 'N-NSM' ] ] ],
		[],
		[
			...Array( 15 ).fill( [] ),
			[
				[ 'ηγαπησεν', 'G25', 'V-AAI-3S' ],
				[ 'ο', 'G3588', 'T-NSM' ],
				[ 'θεος', 'G2316', 'N-NSM' ],
			],
		],
	],
	'I John': [
		[],
		[],
		[],
		[
			...Array( 7 ).fill( [] ),
			[
				[ 'αγαπων', 'G25', 'V-PAP-NSM' ],
				[ 'ο', 'G3588', 'T-NSM' ],
				[ 'θεος', 'G2316', 'N-NSM' ],
			],
		],
	],
};
const index = indexWordVerses( text );

test( 'each word is indexed under the verses it is in, once each, in Bible order', () => {
	assert.deepEqual( index.get( 'H430' ), [
		{
			reference: verse( 'Genesis', 1, 1 ),
			position: at( 'Genesis', 1, 1 ),
		},
		{
			reference: verse( 'Genesis', 1, 3 ),
			position: at( 'Genesis', 1, 3 ),
		},
	] );
	// Under its prefixes.
	assert.equal( index.get( 'H776' ).length, 1 );
	assert.equal( index.get( 'Hb' ), undefined );
} );
