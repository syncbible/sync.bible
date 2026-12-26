import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getEnglishParts } from './verse-text.js';

const kjv = {
	John: [
		[
			[
				[ 'Shall', 'G4043' ],
				[ 'not', 'G3756' ],
				[ 'walk', 'G4043' ],
				[ ',' ],
				[ 'and took up', 'G142 G2983' ],
				[ 'he hath', 'G2192' ],
			],
		],
	],
};

test( 'phrases have every word they translate, but not split helpers', () => {
	const parts = getEnglishParts( { kjv }, 'John.1.1' );
	assert.deepEqual(
		parts.map( ( { numbers } ) => numbers ),
		[ [], [ 'G3756' ], [ 'G4043' ], [], [ 'G142', 'G2983' ], [ 'G2192' ] ]
	);
	assert.equal( parts[ 3 ].hasSpace, false );
} );

test( 'a verse that is missing has no parts', () => {
	assert.deepEqual( getEnglishParts( { kjv }, 'John.9.1' ), [] );
} );
