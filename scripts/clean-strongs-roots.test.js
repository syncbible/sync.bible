import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	normaliseNumber,
	referenceKind,
	cleanEntry,
	computeFamilies,
} from './clean-strongs-roots.js';

const dictionary = {
	H1: {},
	H6: {},
	H10: {},
	H16: {},
	H175: {},
	H204: {},
	H1007: {},
	H2428: {},
	H5689: {},
	H6590: {},
	G25: {},
	G906: {},
	G2892: {},
	G3700: {},
	G4496: {},
	G5442: {},
	G43: {},
	G111: {},
	G2309: {},
	G5087: {},
	G5384: {},
	G3641: {},
	G5590: {},
};

test( 'normaliseNumber keeps numbers that exist', () => {
	assert.equal( normaliseNumber( 'H6', dictionary ), 'H6' );
} );

test( 'normaliseNumber fixes a letter l typed for the digit 1', () => {
	assert.equal( normaliseNumber( 'Hl6', dictionary ), 'H16' );
} );

test( 'normaliseNumber drops leading zeros', () => {
	assert.equal( normaliseNumber( 'H0175', dictionary ), 'H175' );
} );

test( 'normaliseNumber reads a Greek number past the end of Greek as Hebrew', () => {
	assert.equal( normaliseNumber( 'G5689', dictionary ), 'H5689' );
} );

test( 'normaliseNumber gives null for numbers that cannot be recovered', () => {
	assert.equal( normaliseNumber( 'Hkluw1', dictionary ), null );
	assert.equal( normaliseNumber( 'G9999', dictionary ), null );
} );

test( 'referenceKind tells "from" apart from "compare"', () => {
	const text = 'from H6 (אָבַד); Compare H10 (אֲבַדֹּה).';
	assert.equal( referenceKind( text, 'H6' ), 'root' );
	assert.equal( referenceKind( text, 'H10' ), 'compare' );
} );

test( 'referenceKind reads "or compare" after a "from" as compare', () => {
	assert.equal(
		referenceKind(
			'perhaps from (much) (or compare G5689);',
			'H5689',
			'G5689'
		),
		'compare'
	);
} );

test( 'referenceKind carries "see also" across a list', () => {
	const text = 'Aven. See also H204 (אוֹן), H1007 (בֵּית אָוֶן).';
	assert.equal( referenceKind( text, 'H204' ), 'compare' );
	assert.equal( referenceKind( text, 'H1007' ), 'compare' );
} );

test( 'referenceKind marks "akin to" as akin', () => {
	assert.equal(
		referenceKind(
			' akin to the base of G43 (ἀγκάλη)); to be afflicted',
			'G43'
		),
		'akin'
	);
	assert.equal(
		referenceKind(
			' compare the base of G43 (ἀγκάλη)); a receptacle',
			'G43'
		),
		'compare'
	);
} );

test( 'referenceKind matches zero-padded numbers', () => {
	assert.equal(
		referenceKind( 'of Hebrew origin (H0175);', 'H175' ),
		'root'
	);
} );

test( 'referenceKind treats every word joined by "and" as a root', () => {
	const text = 'from H1 (אָב) and H2428 (חַיִל); father of might';
	assert.equal( referenceKind( text, 'H1' ), 'root' );
	assert.equal( referenceKind( text, 'H2428' ), 'root' );
} );

test( 'referenceKind prefers root when a word is both derived from and compared', () => {
	assert.equal(
		referenceKind( 'from H6 (אָבַד); compare H6 again', 'H6' ),
		'root'
	);
} );

test( 'referenceKind gives null when the number is not in the text', () => {
	assert.equal( referenceKind( 'a primitive word;', 'H1' ), null );
} );

test( 'cleanEntry sorts each stored root into roots, compare, akin or related', () => {
	const cleaned = cleanEntry(
		'H9',
		{ family: 'H9', roots: [ 'H10', 'H6', 'G43', 'H1' ], count: 3 },
		{
			derivation: 'from H6 (אָבַד); Compare H10 (אֲבַדֹּה).',
			strongs_def: 'akin to G43',
		},
		dictionary
	);
	assert.deepEqual( cleaned, {
		roots: [ 'H6' ],
		compare: [ 'H10' ],
		akin: [ 'G43' ],
		related: [ 'H1' ],
		count: 3,
	} );
} );

test( 'cleanEntry fixes broken numbers and drops ones it cannot fix', () => {
	const cleaned = cleanEntry(
		'G25',
		{ roots: [ 'G5689', 'Hl6', 'Hkluw1' ] },
		{ derivation: 'perhaps from (much) (or compare G5689); from H16' },
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'H16' ] );
	assert.deepEqual( cleaned.compare, [ 'H5689' ] );
	assert.equal( cleaned.related, undefined );
} );

test( 'cleanEntry drops a word listed as its own root', () => {
	const cleaned = cleanEntry(
		'H6',
		{ roots: [ 'H6', 'H1' ] },
		{ derivation: 'from H1' },
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'H1' ] );
} );

test( 'cleanEntry adds roots the derivation names but the data missed', () => {
	const cleaned = cleanEntry(
		'H32',
		{ roots: [ 'H2428' ] },
		{ derivation: 'from H1 (אָב) and H2428 (חַיִל); father of might' },
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'H1', 'H2428' ] );
} );

test( 'cleanEntry lists roots in the order the derivation gives them', () => {
	const cleaned = cleanEntry(
		'H32',
		{ roots: [ 'H2428', 'H1' ] },
		{ derivation: 'from H1 (אָב) and H2428 (חַיִל)' },
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'H1', 'H2428' ] );
} );

test( 'cleanEntry leaves out empty lists', () => {
	const cleaned = cleanEntry(
		'H1',
		{ family: 'H1', count: 1213 },
		{ derivation: 'a primitive word;' },
		dictionary
	);
	assert.deepEqual( cleaned, { count: 1213 } );
} );

test( 'computeFamilies follows the first root to the top of the chain', () => {
	const families = computeFamilies( {
		H1: {},
		H2: { roots: [ 'H1' ] },
		H3: { roots: [ 'H2', 'H6' ] },
		H6: {},
	} );
	assert.deepEqual( families, { H1: 'H1', H2: 'H1', H3: 'H1', H6: 'H6' } );
} );

test( 'computeFamilies stops on a loop instead of running forever', () => {
	const families = computeFamilies( {
		H1: { roots: [ 'H2' ] },
		H2: { roots: [ 'H1' ] },
	} );
	assert.ok( [ 'H1', 'H2' ].includes( families.H1 ) );
	assert.equal( families.H1, families.H2 );
} );

test( 'computeFamilies ignores roots that are not in the data', () => {
	const families = computeFamilies( { H1: { roots: [ 'H99' ] } } );
	assert.deepEqual( families, { H1: 'H1' } );
} );

test( 'cleanEntry gives the same result when run on its own output', () => {
	const word = {
		derivation: 'from H6 (אָבַד); Compare H10 (אֲבַדֹּה).',
		strongs_def: 'akin to G43',
	};
	const once = cleanEntry(
		'H9',
		{ roots: [ 'H10', 'H6', 'G43', 'H1' ], count: 3 },
		word,
		dictionary
	);
	assert.deepEqual( cleanEntry( 'H9', once, word, dictionary ), once );
} );

test( 'cleanEntry still finds a Hebrew number the text spells as Greek on a rerun', () => {
	const word = { derivation: 'perhaps from (much) (or compare G5689);' };
	const once = cleanEntry( 'G25', { roots: [ 'G5689' ] }, word, dictionary );
	assert.deepEqual( once.compare, [ 'H5689' ] );
	assert.deepEqual( cleanEntry( 'G25', once, word, dictionary ), once );
} );

test( 'cleanEntry applies known corrections to mistyped numbers', () => {
	// Strong's gives G3642 as from G3641 and G5590 (ψυχή), not G6590.
	const cleaned = cleanEntry(
		'G3642',
		{ roots: [ 'G3641', 'G6590' ] },
		{ derivation: 'from G3641 (ὀλίγος) and G6590;' },
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'G3641', 'G5590' ] );
} );

test( 'cleanEntry only takes a root from the definition when it says "from"', () => {
	const cleaned = cleanEntry(
		'G5368',
		{ roots: [ 'G5384', 'G25', 'G2309' ] },
		{
			derivation: 'from G5384 (φίλος);',
			strongs_def:
				'to be a friend to; while G25 (ἀγαπάω) is wider: much as G2309 (θέλω)',
		},
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'G5384' ] );
	assert.deepEqual( cleaned.compare, [ 'G25', 'G2309' ] );
} );

test( 'cleanEntry keeps a root the definition gives with "from"', () => {
	// Greek derivations often carry on into the definition.
	const cleaned = cleanEntry(
		'G111',
		{ roots: [ 'G5087' ] },
		{
			derivation: 'from G1 (as a negative particle) and a derivative of',
			strongs_def: ' from the base of G5087 (τίθημι)); illegal',
		},
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'G5087' ] );
} );

test( 'referenceKind reads "differing from" and "borrowed from" as compare', () => {
	assert.equal(
		referenceKind(
			'to fling (with a quick toss, thus differing from G906',
			'G906'
		),
		'compare'
	);
	assert.equal(
		referenceKind(
			'the others being borrowed from the equivalent G3700',
			'G3700'
		),
		'compare'
	);
	assert.equal(
		referenceKind( 'thus distinguished on the one hand from G906', 'G906' ),
		'compare'
	);
} );

test( 'cleanEntry takes roots from the first clause of the definition only', () => {
	const cleaned = cleanEntry(
		'G444',
		{ roots: [ 'G3700', 'G5442', 'G2892' ] },
		{
			derivation: 'from G435 (ἀνήρ) and (the countenance;',
			strongs_def:
				' from G3700 (ὀπτάνομαι)); man-faced; thus differing from G5442 (φυλάσσω); and from G2892 (κουστωδία)',
		},
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'G3700' ] );
	assert.deepEqual( cleaned.compare, [ 'G5442', 'G2892' ] );
} );
