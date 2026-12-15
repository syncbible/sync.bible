import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// searchApi.js is a plain script the web worker loads with importScripts, so
// run it the same way here, with the globals worker.js gives it.
const context = vm.createContext( {
	javascripture: { api: {} },
	allBooks: [ 'Genesis' ],
} );
vm.runInContext(
	readFileSync(
		new URL( '../../public/api/searchApi.js', import.meta.url ),
		'utf8'
	),
	context
);

const data = {
	Genesis: [
		[
			// 1:1
			[
				[ 'In the beginning', 'H7225', 'HR/Ncfsa' ],
				[ 'God', 'H430', 'HNcmpa' ],
				[ 'the earth.', 'H776', 'HNcbsa' ],
			],
			// 1:2
			[
				[ 'And the earth', 'H776', 'HNcbsa' ],
				[ 'good', 'H2896', 'HAamsa' ],
			],
			// 1:3
			[
				[ 'to us-ward', 'H413', 'HR' ],
				[ 'the Lamb’s', 'H7716', 'HNcbsa' ],
			],
			// 1:4
			[ [ 'go', 'H3212', 'HVqv2ms' ] ],
		],
	],
};

const search = ( parameters ) =>
	Array.from(
		context.javascripture.api.search.getReferences(
			{
				word: '',
				lemma: '',
				morph: '',
				clusivity: 'exclusive',
				range: 'verse',
				strict: false,
				...parameters,
			},
			data
		),
		( { reference } ) => reference
	);

const V1 = 'Genesis.1.1';
const V2 = 'Genesis.1.2';
const V3 = 'Genesis.1.3';

test( 'search ignores punctuation around the words searched for', () => {
	assert.deepEqual( search( { word: 'earth' } ), [ V1, V2 ] );
	for ( const word of [ 'earth,', 'earth.', '“earth”', '(earth' ] ) {
		assert.deepEqual( search( { word } ), [ V1, V2 ], word );
		assert.deepEqual( search( { word, strict: true } ), [ V1, V2 ], word );
	}
	assert.deepEqual( search( { word: 'beginning, god' } ), [ V1 ] );
	assert.deepEqual( search( { word: 'earth,', lemma: 'H2896' } ), [ V2 ] );
} );

test( 'search does not treat words as regular expressions', () => {
	// As a pattern, "god?" matches "go" too.
	assert.deepEqual( search( { word: 'god?' } ), [ V1 ] );
	assert.deepEqual( search( { word: 'g.d' } ), [] );
	assert.deepEqual( search( { word: 'ea(rth' } ), [] );
} );

test( 'search finds nothing for punctuation on its own', () => {
	for ( const word of [ '(', '.', '?', '*', ', .' ] ) {
		assert.deepEqual( search( { word } ), [], word );
	}
} );

test( 'search ignores punctuation standing between words', () => {
	assert.deepEqual( search( { word: 'god - earth' } ), [ V1 ] );
} );

test( 'search keeps punctuation inside words', () => {
	assert.deepEqual( search( { word: 'us-ward' } ), [ V3 ] );
	assert.deepEqual( search( { word: 'usward' } ), [] );
} );

test( 'search matches straight and curly apostrophes', () => {
	for ( const word of [ 'lamb’s', "lamb's", "Lamb's," ] ) {
		assert.deepEqual( search( { word } ), [ V3 ], word );
		assert.deepEqual( search( { word, strict: true } ), [ V3 ], word );
	}
} );

test( 'search still matches parts of words unless strict', () => {
	assert.deepEqual( search( { word: 'eart' } ), [ V1, V2 ] );
	assert.deepEqual( search( { word: 'eart', strict: true } ), [] );
} );

test( "search still matches Strong's numbers and morphology", () => {
	assert.deepEqual( search( { lemma: 'H776' } ), [ V1, V2 ] );
	assert.deepEqual( search( { lemma: 'H77' } ), [] );
	assert.deepEqual( search( { morph: 'HNcb' } ), [ V1, V2, V3 ] );
	assert.deepEqual( search( { word: 'earth', lemma: 'H2896' } ), [ V2 ] );
} );

test( 'search leaves the parameters it is given alone', () => {
	// The page matches results to searches by these parameters.
	const parameters = {
		word: "Lamb's,",
		clusivity: 'exclusive',
		range: 'verse',
	};
	context.javascripture.api.search.getReferences( parameters, data );
	assert.equal( parameters.word, "Lamb's," );
} );
