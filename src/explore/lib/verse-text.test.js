import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	getEnglishParts,
	getHebrewOrGreekParts,
	getSharedWording,
	getWording,
} from './verse-text.js';

const data = {
	kjv: {
		Ruth: [
			[
				[
					[ 'And David kept', 'H7462' ],
					[ 'a lion', 'H738' ],
					[ ',' ],
					[ 'and took up', 'H935 H5375' ],
				],
				[
					[ 'Shall feed', 'H7462' ],
					[ 'the lion', 'H738' ],
				],
			],
		],
	},
	text: { Ruth: [ [ [ [ 'ה/ארי', 'Hd/H738', 'HTd/Ncmsa' ] ] ] ] },
	usualEnglish: { H1677: 'bear' },
};

test( 'English phrases have every word they translate', () => {
	const parts = getEnglishParts( data, 'Ruth.1.1' );
	assert.deepEqual(
		parts.map( ( { numbers } ) => numbers ),
		[ [ 'H7462' ], [ 'H738' ], [], [ 'H935', 'H5375' ] ]
	);
	assert.equal( parts[ 2 ].hasSpace, false );
} );

test( 'a helper word split from its verb has no number, unless it is alone', () => {
	const kjv = {
		John: [
			[
				[
					[ 'Shall', 'G4043' ],
					[ 'not', 'G3756' ],
					[ 'walk', 'G4043' ],
					[ 'he hath', 'G2192' ],
				],
			],
		],
	};
	assert.deepEqual(
		getEnglishParts( { kjv }, 'John.1.1' ).map( ( { numbers } ) => numbers ),
		[ [], [ 'G3756' ], [ 'G4043' ], [ 'G2192' ] ]
	);
} );

test( 'Hebrew and Greek words have their number', () => {
	const [ part ] = getHebrewOrGreekParts( data, 'Ruth.1.1' );
	assert.equal( part.text, 'הארי' );
	assert.deepEqual( part.numbers, [ 'H738' ] );
} );

test( 'a verse that is missing has no parts', () => {
	assert.deepEqual( getEnglishParts( data, 'Ruth.9.1' ), [] );
	assert.deepEqual( getHebrewOrGreekParts( data, 'Ruth.9.1' ), [] );
} );

test( 'a word is called what it is there, or usually', () => {
	assert.equal( getWording( data, 'Ruth.1.1', 'H738' ), 'lion' );
	assert.equal( getWording( data, 'Ruth.1.1', 'H1677' ), 'bear' );
	assert.equal( getWording( data, 'Ruth.1.1', 'H1' ), 'H1' );
} );

test( 'a shared word shows both wordings only if they differ', () => {
	const get = ( strongs ) =>
		getSharedWording( data, 'Ruth.1.1', 'Ruth.1.2', strongs );
	assert.equal( get( 'H738' ), 'lion' );
	assert.equal( get( 'H7462' ), 'David kept → feed' );
} );
