import { test } from 'node:test';
import assert from 'node:assert/strict';

import { indexWords, searchMap } from './map-search.js';

const index = indexWords( {
	text: {
		Genesis: [
			[
				[
					[ 'אהב', 'H157' ],
					[ 'לא', 'H3808' ],
				],
				[ [ 'לא', 'H3808' ] ],
			],
		],
		John: [
			[
				[
					[ 'ηγαπησεν', 'G25' ],
					[ 'κοσμον', 'G2889' ],
				],
				[
					[ 'αγαπη', 'G26' ],
					[ 'κοσμος', 'G2889' ],
					[ 'αγαπα', 'G25' ],
				],
				[ [ 'αγαπα', 'G25' ] ],
			],
		],
	},
	translation: {
		Genesis: [ [ [ [ 'and he loved', 'H157' ] ], [] ] ],
		John: [
			[
				[
					[ 'loved', 'G25' ],
					[ 'the world', 'G3588 G2889' ],
				],
				[
					[ 'love', 'G26' ],
					[ 'loved', 'G25' ],
					[ 'the whole world', 'G2889' ],
				],
				[ [ 'loveth', 'G25' ] ],
			],
		],
	},
	dictionary: {
		G25: { lemma: 'ἀγαπάω', translit: 'agapáō' },
		G26: { lemma: 'ἀγάπη', translit: 'agápē' },
		G2889: { lemma: 'κόσμος', translit: 'kósmos' },
		H157: { lemma: 'אָהַב', xlit: 'ʼâhab' },
		H3808: { lemma: 'לֹא', xlit: 'lôʼ' },
	},
	usualEnglish: {
		G25: 'love',
		G26: 'love',
		G2889: 'world',
		H157: 'loved',
		H3808: 'not',
	},
} );
const find = ( query ) => searchMap( query, index ).map( ( { id } ) => id );

test( 'finds words by how they are translated, the most used first', () => {
	assert.deepEqual( find( 'loved' ).slice( 0, 2 ), [ 'G25', 'H157' ] );
	assert.deepEqual( find( 'World' ), [ 'G2889' ] );
	assert.deepEqual( find( 'whole world' ), [ 'G2889' ] );
} );

test( 'finds words the translation leaves untagged by their usual English', () => {
	assert.deepEqual( find( 'not' ), [ 'H3808' ] );
} );

test( 'finds words from part of one, after whole matches', () => {
	assert.deepEqual( find( 'wor' ), [ 'G2889' ] );
	assert.equal( find( 'love' )[ 0 ], 'G25' );
	assert.ok( find( 'love' ).includes( 'H157' ) );
} );

test( "finds Greek and Hebrew words, however they're written", () => {
	assert.deepEqual( find( 'κόσμος' ), [ 'G2889' ] );
	assert.deepEqual( find( 'κοσμον' ), [ 'G2889' ] );
	assert.deepEqual( find( 'אָהַב' ), [ 'H157' ] );
	assert.deepEqual( find( 'kosmos' ), [ 'G2889' ] );
} );

test( "finds words by Strong's number", () => {
	assert.deepEqual( find( 'g25' ), [ 'G25' ] );
	assert.deepEqual( find( 'G2' ), [ 'G25', 'G2889', 'G26' ] );
} );

test( 'says what each word is', () => {
	assert.deepEqual( searchMap( 'κοσμος', index )[ 0 ], {
		id: 'G2889',
		type: 'word',
		label: 'κόσμος',
		english: 'world',
		count: 2,
	} );
} );

test( 'finds verses, with short names and different marks', () => {
	for ( const query of [
		'John 3:16',
		'jn 3.16',
		'joh 3 16',
		'John 3 v16',
	] ) {
		assert.deepEqual( searchMap( query, index )[ 0 ], {
			id: 'John.3.16',
			type: 'verse',
			label: 'John 3:16',
		} );
	}
	assert.equal( find( '1 John 4:9' )[ 0 ], 'I John.4.9' );
	assert.equal( find( 'I John 4:9' )[ 0 ], 'I John.4.9' );
	assert.equal( find( 'ps 23' )[ 0 ], 'Psalms.23.1' );
	assert.equal( find( 'song 2:1' )[ 0 ], 'Song of Solomon.2.1' );
} );

test( "doesn't find verses that don't exist", () => {
	assert.deepEqual( find( 'John 3:99' ), [] );
	assert.deepEqual( find( 'John 99' ), [] );
} );

test( 'finds nothing for an empty search', () => {
	assert.deepEqual( find( '  ' ), [] );
} );
