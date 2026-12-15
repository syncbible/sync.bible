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

// Phrases, in quotation marks.

const searchVerses = ( verses, parameters ) =>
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
			{ Genesis: [ verses ] }
		)
	);

// The verse numbers found.
const findVerses = ( verses, parameters ) =>
	searchVerses( verses, parameters ).map( ( { reference } ) =>
		Number( reference.split( '.' )[ 2 ] )
	);

const phraseVerses = [
	// 1: as in the KJV
	[
		[ 'In the beginning', 'H7225' ],
		[ 'God', 'H430' ],
		[ 'created', 'H1254' ],
	],
	// 2: as in the ESV
	[ [ 'In the' ], [ 'beginning', 'H7225' ], [ ',' ], [ 'God', 'H430' ] ],
	// 3: the same words in another order
	[
		[ 'the beginning', 'H7225' ],
		[ 'in', 'H871' ],
		[ 'God', 'H430' ],
	],
	// 4: with a word in between
	[ [ 'in the' ], [ 'very' ], [ 'beginning', 'H7225' ] ],
];

test( 'a phrase finds words next to each other, in order', () => {
	assert.deepEqual(
		findVerses( phraseVerses, { word: '"in the beginning"' } ),
		[ 1, 2 ]
	);
	// Without the quotation marks, the words can be anywhere in the verse.
	assert.deepEqual(
		findVerses( phraseVerses, { word: 'in the beginning' } ),
		[ 1, 2, 3, 4 ]
	);
} );

test( 'a phrase can use any style of quotation marks', () => {
	for ( const word of [
		'“in the beginning”',
		'„in the beginning“',
		'«in the beginning»',
		'  " In  the beginning, " ',
	] ) {
		assert.deepEqual(
			findVerses( phraseVerses, { word } ),
			[ 1, 2 ],
			word
		);
	}
} );

test( 'a phrase ignores punctuation in the text', () => {
	assert.deepEqual(
		findVerses( phraseVerses, { word: '"beginning God"' } ),
		[ 1, 2 ]
	);
	assert.deepEqual(
		findVerses( [ [ [ 'the earth—that' ], [ 'us-ward' ] ] ], {
			word: '"earth that us-ward"',
		} ),
		[ 1 ]
	);
} );

test( 'a phrase matches whole words, even when not strict', () => {
	const verses = [ [ [ 'she gave her' ] ], [ [ 'he gave' ], [ 'her' ] ] ];
	assert.deepEqual( findVerses( verses, { word: '"he gave"' } ), [ 2 ] );
	assert.deepEqual( findVerses( verses, { word: '"gave he"' } ), [] );
} );

test( 'a phrase matches apostrophes however they are typed or stored', () => {
	const verses = [
		[ [ 'the LORD’s', 'H3068' ], [ 'passover' ] ],
		[ [ 'the LORD', 'H3068' ], [ '’s passover' ] ],
		[ [ 'the LORD', 'H3068' ], [ 'passover' ] ],
	];
	for ( const word of [
		'"the lord\'s passover"',
		'"the lord’s passover"',
	] ) {
		assert.deepEqual( findVerses( verses, { word } ), [ 1, 2 ], word );
	}
} );

test( 'a phrase ignores the prefix breaks stored in Hebrew words', () => {
	const verses = [
		[
			[ 'ב/ראשית', 'Hb/H7225' ],
			[ 'ברא', 'H1254' ],
			[ 'אלהים', 'H430' ],
			[ 'ו/ה/ארץ', 'Hc/Hd/H776' ],
		],
	];
	for ( const word of [ '"בראשית ברא"', '"אלהים והארץ"' ] ) {
		assert.deepEqual( findVerses( verses, { word } ), [ 1 ], word );
	}
	// Elsewhere a slash separates words.
	assert.deepEqual(
		findVerses( [ [ [ 'nach/vor dem' ] ] ], { word: '"vor dem"' } ),
		[ 1 ]
	);
} );

test( 'a phrase stays within a verse, and lists it once', () => {
	assert.deepEqual(
		findVerses( [ [ [ 'holy holy' ] ], [ [ 'holy is he' ] ] ], {
			word: '"holy holy holy"',
		} ),
		[]
	);
	for ( const clusivity of [ 'exclusive', 'inclusive' ] ) {
		assert.deepEqual(
			findVerses( [ [ [ 'and God said' ], [ 'so' ], [ 'God said' ] ] ], {
				word: '"god said"',
				clusivity,
			} ),
			[ 1 ],
			clusivity
		);
	}
} );

test( 'a phrase combines with words, numbers and other phrases', () => {
	const find = ( parameters ) => findVerses( phraseVerses, parameters );
	const word = '"in the beginning"';
	assert.deepEqual( find( { word: word + ' created' } ), [ 1 ] );
	assert.deepEqual( find( { word: 'created ' + word } ), [ 1 ] );
	assert.deepEqual( find( { word, lemma: 'H1254' } ), [ 1 ] );
	assert.deepEqual( find( { word: word + ' "god created"' } ), [ 1 ] );
	assert.deepEqual( find( { word: word + ' "created god"' } ), [] );
	assert.deepEqual(
		find( { word: word + ' very', clusivity: 'inclusive' } ),
		[ 1, 2, 4 ]
	);
	// Words in different verses of the chapter.
	assert.deepEqual( find( { word: word + ' very' } ), [] );
	assert.equal(
		find( { word: word + ' very', range: 'chapter' } ).length,
		1
	);
} );

test( 'a phrase reports the words it matched', () => {
	const [ result ] = searchVerses( phraseVerses, {
		word: '"the beginning god"',
	} );
	assert.deepEqual(
		Array.from(
			result.matchDetails,
			( { strongsNumber } ) => strongsNumber
		),
		[ 'H7225', 'H430' ]
	);
} );

test( 'a phrase works in scripts written without spaces', () => {
	const verses = [
		// Word by word, and a verse in one piece.
		[
			[ '太初', 'G746' ],
			[ '有', 'G1510' ],
			[ '道', 'G3056' ],
			[ '，' ],
			[ '道' ],
		],
		[ [ '太初有道，道与　神同在' ] ],
		[ [ '道有太初' ] ],
	];
	assert.deepEqual( findVerses( verses, { word: '"太初有道"' } ), [ 1, 2 ] );
	assert.deepEqual( findVerses( verses, { word: '"有道，道"' } ), [ 1, 2 ] );
	assert.deepEqual(
		findVerses( [ [ [ '初めに、ことばがあった。' ] ] ], {
			word: '"ことばが"',
		} ),
		[ 1 ]
	);
	// Thai, with the zero-width spaces some Bibles have.
	assert.deepEqual(
		findVerses( [ [ [ 'ทรงเป็นอยู่​แล้ว' ] ] ], {
			word: '"เป็นอยู่แล้ว"',
		} ),
		[ 1 ]
	);
} );

test( 'empty and unfinished quotation marks are ignored', () => {
	assert.deepEqual( findVerses( phraseVerses, { word: '""' } ), [] );
	assert.deepEqual( findVerses( phraseVerses, { word: '"," very' } ), [ 4 ] );
	assert.deepEqual(
		findVerses( phraseVerses, { word: '"in the beginning' } ),
		[ 1, 2, 3, 4 ]
	);
} );

test( 'the phrase option searches for all the words as one phrase', () => {
	const find = ( parameters ) =>
		findVerses( phraseVerses, { phrase: true, ...parameters } );
	// With or without quotation marks, finished or not.
	for ( const word of [
		'in the beginning',
		'"in the beginning"',
		'in "the beginning"',
		'"in the beginning',
	] ) {
		assert.deepEqual( find( { word } ), [ 1, 2 ], word );
	}
	assert.deepEqual( find( { word: 'in the beginning created' } ), [] );
	assert.deepEqual( find( { word: 'in the beginning', lemma: 'H1254' } ), [
		1,
	] );
	// It only applies to words.
	assert.deepEqual( find( { lemma: 'H7225' } ), [ 1, 2, 3, 4 ] );
	assert.deepEqual( find( { word: '' } ), [] );
} );

// Whole words, the default in the search form.

const findStrict = ( texts, word ) =>
	findVerses(
		texts.map( ( text ) => [ [ text ] ] ),
		{ word, strict: true }
	);

test( 'whole words can be next to apostrophes, hyphens and dashes', () => {
	const french = [ 'l’Éternel, dit', "l'Éternel", 'éternelle', 'Éternel' ];
	assert.deepEqual( findStrict( french, 'éternel' ), [ 1, 2, 4 ] );
	assert.deepEqual( findStrict( french, "l'éternel" ), [ 1, 2 ] );

	const lord = [
		'the LORD’s',
		'lords',
		'my lords— the',
		'lord—that',
		'lorded',
	];
	assert.deepEqual( findStrict( lord, 'lord' ), [ 1, 4 ] );
	assert.deepEqual( findStrict( lord, "lord's" ), [ 1 ] );

	assert.deepEqual( findStrict( [ 'Saint-Esprit', 'esprits' ], 'esprit' ), [
		1,
	] );
	assert.deepEqual( findStrict( [ 'כי־אלהים', 'אלהיםה' ], 'אלהים' ), [ 1 ] );
} );

test( 'whole words are found after a part of a word that matches', () => {
	assert.deepEqual( findStrict( [ 'sons-son', 'sons-sons' ], 'son' ), [ 1 ] );
} );

test( 'accents are part of a whole word', () => {
	// The accent is a character of its own here.
	assert.deepEqual( findStrict( [ 'café', 'cafe' ], 'cafe' ), [ 2 ] );
} );

test( 'whole words match inside text written without spaces', () => {
	assert.deepEqual( findStrict( [ '在起初天主創造了天地。' ], '天主' ), [
		1,
	] );
	assert.deepEqual( findStrict( [ 'イスラエルのことばを' ], 'ことば' ), [
		1,
	] );
	assert.deepEqual( findStrict( [ 'ในเริ่มแรกนั้นพระเจ้าทรง' ], 'พระเจ้า' ), [
		1,
	] );
} );

test( 'whole words only apply to words, not morphology', () => {
	assert.deepEqual( search( { morph: 'HNcb', strict: true } ), [
		V1,
		V2,
		V3,
	] );
	assert.deepEqual(
		search( { word: 'eart', morph: 'HNcb', strict: true } ),
		[]
	);
} );

test( 'whole words match Korean words with particles attached', () => {
	const korean = [ '태초에 하나님이 천지를', '하나님의 신은', '천지를' ];
	assert.deepEqual( findStrict( korean, '하나님' ), [ 1, 2 ] );
	// Korean has spaces, so phrases still match whole words.
	assert.deepEqual( findStrict( korean, '"태초에 하나님이"' ), [ 1 ] );
	assert.deepEqual( findStrict( korean, '"태초에하나님이"' ), [] );
} );
