import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	normaliseNumber,
	referenceKind,
	cleanEntry,
	computeFamilies,
	AFFIXES,
	greekXmlEntries,
	isPrimitive,
	verseLinks,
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
	G40: {},
	G1563: {},
	G2413: {},
	G3778: {},
	G4477: {},
	G4724: {},
	H410: {},
	H4910: {},
	H4911: {},
	H5352: {},
	H5973: {},
	H7000: {},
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

test( 'computeFamilies skips prefixes and suffixes while there is another root', () => {
	const isAffix = ( id ) => AFFIXES.has( id );
	const families = computeFamilies(
		{
			// συγγένεια is from συγγενής, from σύν and γένος.
			G4772: { roots: [ 'G4773' ] },
			G4773: { roots: [ 'G4862', 'G1085' ] },
			G1085: {},
			G4862: {},
			// κοινός is from σύν alone.
			G2839: { roots: [ 'G4862' ] },
			// καθάπερ is κατά and -περ, both affixes.
			G2509: { roots: [ 'G2596', 'G4007' ] },
			G2596: {},
			G4007: {},
		},
		undefined,
		isAffix
	);
	assert.equal( families.G4772, 'G1085' );
	assert.equal( families.G4773, 'G1085' );
	assert.equal( families.G2839, 'G4862' );
	assert.equal( families.G2509, 'G2596' );
} );

test( 'computeFamilies stops on a loop instead of running forever', () => {
	const families = computeFamilies( {
		H1: { roots: [ 'H2' ] },
		H2: { roots: [ 'H1' ] },
	} );
	assert.ok( [ 'H1', 'H2' ].includes( families.H1 ) );
	assert.equal( families.H1, families.H2 );
} );

test( 'referenceKind reads words set beside another as compare', () => {
	[
		// H3027.
		[
			'a primitive word; in distinction from H3709 (כַּף), the closed one);',
			'H3709',
		],
		// H982.
		[
			'a primitive root; properly, to hide for refuge (but not so precipitately as H2620 (חָסָה));',
			'H2620',
		],
		// H5284.
		[
			'patrial from a place corresponding in name (but not identical) with H5279 (נַעֲמָה);',
			'H5279',
		],
		// H539.
		[
			'a primitive root; (Isaiah 30:21; interchangeable with H541 (אָמַן), to go to the right hand)',
			'H541',
		],
		// H5006.
		[
			'a primitive root; in Ecclesiastes 12:5, by interchange for H5132 (נוּץ), to bloom',
			'H5132',
		],
		// G1722.
		[
			'a primary preposition denoting (fixed) position, i.e. a relation of rest (intermediate between G1519 (εἰς) and G1537 (ἐκ));',
			'G1537',
		],
		// H757, H904 and H5508.
		[
			'patrial from another place (in Palestine) of similar name with H751 (אֶרֶךְ);',
			'H751',
		],
		[ 'or בִּגְתָנָא; of similar derivation to H903 (בִּגְתָא);', 'H903' ],
		[ 'similar to H5507 (סֹחֵרָה);', 'H5507' ],
		// H1100, H6249 and H2661.
		[
			'from H1097 (בְּלִי) and H3276 (יַעַל);(often in connection with H376 (אִישׁ), H802 (אִשָּׁה), H1121 (בֵּן), etc.)',
			'H802',
		],
		[
			'apparently masculine plural construction of H6247 (עֶשֶׁת) in the sense of an afterthought (used only in connection with H6240 (עָשָׂר) in lieu of H259 (אֶחָד))',
			'H6240',
		],
		[
			'from H2658 (חָפַר); a hole; only in connection with H6512 (פֵּרָה), which ought rather to be joined as one word, thus חַפַרְפֵּרָה; by reduplication from H2658 (חָפַר);',
			'H6512',
		],
		// G5315.
		[
			'a primary verb (used as an alternate of G2068 (ἐσθίω) in certain tenses);',
			'G2068',
		],
		// H973.
		[
			'a primitive root; to loath abhor, get hastily (from the margin for H926 (בָּהַל)).',
			'H926',
		],
		// H1626, H4762, H1656, H4151, H8241, H4263, G1490, G4412, H8438, H528.
		[
			'from H1641 (גָּרַר) (as in H1625 (גֵּרָה)); properly, (like H1620 (גַּרְגַּר)) a kernel',
			'H1620',
		],
		[ 'or מַרֵשָׁה; formed like H4761 (מַרְאָשָׁה); summit;', 'H4761' ],
		[ 'from H1652 (גָּשַׁם); equivalent to H1653 (גֶּשֶׁם)', 'H1653' ],
		[ 'from H3259 (יָעַד); (as in H4150 (מוֹעֵד));', 'H4150' ],
		[
			'from H7857 (שָׁטַף) (for alliteration with H7110 (קֶצֶף));',
			'H7110',
		],
		[
			'from H2550 (חָמַל); (by paronomasia with H4261 (מַחְמָד)) delight',
			'H4261',
		],
		[
			'from G1487 (εἰ), G1161 (δέ), and G3361 (μή) (sometimes with G1065 (γέ) added);',
			'G1065',
		],
		[
			'neuter of G4413 (πρῶτος) as adverb (with or without G3588 (ὁ));',
			'G3588',
		],
		[
			'from H3216 (יָלַע); a maggot (as voracious); specifically (often with ellipsis of H8144 (שָׁנִי))',
			'H8144',
		],
		[
			'of Egyptian derivation; used only as an adjunct of H4996 (נֹא)',
			'H4996',
		],
		// H3389.
		[
			'a dual (in allusion to its two main hills (the true pointing, at least of the former reading, seems to be that of H3390 (יְרוּשָׁלֵם))); probably from H3384 (יָרָה) and H7999 (שָׁלַם);',
			'H3390',
		],
	].forEach( ( [ text, strongsNumber ] ) =>
		assert.equal( referenceKind( text, strongsNumber ), 'compare', text )
	);
} );

test( 'referenceKind still reads "an equivalent to" as a root', () => {
	assert.equal(
		referenceKind(
			'feminine of (an equivalent to) H2905 (טוּר);',
			'H2905'
		),
		'root'
	);
} );

test( "verseLinks finds Strong's numbers made from verse numbers", () => {
	assert.deepEqual(
		[
			...verseLinks(
				'or נָסָה; (Psalm 4:6 (H7 (אֲבַד))), a primitive root;'
			),
		],
		[ 'H7' ]
	);
	assert.deepEqual(
		[
			...verseLinks(
				'(Zechariah H12 (אַבְדָן)) or מְגִדּוֹ; from H1413 (גָּדַד);'
			),
		],
		[ 'H12' ]
	);
	assert.deepEqual(
		[ ...verseLinks( 'or עַוָּא; (2 Kings 17:24), for H5754 (עַוָּה);' ) ],
		[]
	);
} );

test( 'cleanEntry keeps a root filed by hand that a rule would compare', () => {
	// τάλαντον is from τλάω, "equivalent to" φέρω, so the rule for
	// "equivalent to X" would make φέρω a comparison.
	const word = {
		derivation:
			'neuter of a presumed derivative of the original form of τλάω (to bear; equivalent to G5342);',
	};
	const words = { G5007: {}, G5342: {} };
	assert.equal( referenceKind( word.derivation, 'G5342' ), 'compare' );
	const cleaned = cleanEntry(
		'G5007',
		{ roots: [ 'G5342' ], count: 3 },
		word,
		words
	);
	assert.deepEqual( cleaned, { roots: [ 'G5342' ], count: 3 } );
	assert.deepEqual( cleanEntry( 'G5007', cleaned, word, words ), cleaned );
} );

test( 'cleanEntry compares a link filed by hand that a rule would keep', () => {
	const word = {
		derivation:
			'from H1924 (הֲדַר) and H5828 (עֵזֶר); Hadar (i.e. Hadad, H1908 (הֲדַד)) is his help; (i.e. Hadadezer, H1909 (הֲדַדְעֶזֶר))',
	};
	const words = { H1908: {}, H1909: {}, H1924: {}, H1928: {}, H5828: {} };
	const cleaned = cleanEntry(
		'H1928',
		{ roots: [ 'H1924', 'H5828', 'H1908', 'H1909' ] },
		word,
		words
	);
	assert.deepEqual( cleaned, {
		roots: [ 'H1924', 'H5828' ],
		compare: [ 'H1908', 'H1909' ],
	} );
	assert.deepEqual( cleanEntry( 'H1928', cleaned, word, words ), cleaned );
} );

test( 'cleanEntry drops roots made from verse numbers', () => {
	const cleaned = cleanEntry(
		'H5612',
		{ roots: [ 'H9', 'H5608' ] },
		{
			derivation:
				'or (feminine) סִפְרָה; (Psalm 56:8 (H9 (אֲבֵדָה))), from H5608 (סָפַר);',
		},
		{ H9: {}, H5608: {}, H5612: {} }
	);
	assert.deepEqual( cleaned, { roots: [ 'H5608' ] } );
} );

test( 'referenceKind still reads "from the alternate of" as a root', () => {
	assert.equal(
		referenceKind( 'from the alternate of G4098 (πίπτω);', 'G4098' ),
		'root'
	);
} );

test( 'referenceKind keeps a root after a comparison in the same entry', () => {
	assert.equal(
		referenceKind(
			'a dual (in allusion to its two main hills (the true pointing seems to be that of H3390)); probably from H3384 (יָרָה);',
			'H3384'
		),
		'root'
	);
} );

test( 'isPrimitive reads "a primitive root" and "a primary verb"', () => {
	assert.equal( isPrimitive( { derivation: 'a primitive root;' } ), true );
	assert.equal(
		isPrimitive( { derivation: '; a primitive root; meaning…' } ),
		true
	);
	assert.equal( isPrimitive( { derivation: 'a primary verb;' } ), true );
	assert.equal( isPrimitive( { derivation: 'from H4843 (מָרַר);' } ), false );
	assert.equal( isPrimitive( undefined ), false );
} );

test( 'computeFamilies heads a loop with its primitive word', () => {
	// H4843 is "a primitive root… used only as denominative from H4751",
	// and H4751 is "from H4843".
	const entries = {
		H4751: { roots: [ 'H4843' ] },
		H4843: { roots: [ 'H4751' ] },
		H4752: { roots: [ 'H4751' ] },
	};
	const families = computeFamilies( entries, ( id ) => id === 'H4843' );
	assert.deepEqual( families, {
		H4751: 'H4843',
		H4843: 'H4843',
		H4752: 'H4843',
	} );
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

const GREEK_XML = `<entries><entry strongs="01565">
 <strongs>1565</strongs>   <greek BETA="E)KEI=NOS" unicode="ἐκεῖνος" translit="ekeînos"/>   <pronunciation strongs="ek-i'-nos"/>

 <strongs_derivation>from <strongsref language="GREEK" strongs="1563"/>;</strongs_derivation><strongs_def> that one (or (neuter) thing)</strongs_def><kjv_def>:--he, it, the other (same).</kjv_def> See also <strongsref language="GREEK" strongs="3778"/>.
</entry><entry strongs="00025">
 <strongs_derivation>perhaps from <greek BETA="A)/GAN" unicode="ἄγαν" translit="ágan"/> (much) (or compare <strongsref language="HEBREW" strongs="05689"/>);</strongs_derivation><strongs_def> to love</strongs_def><kjv_def>:--(be-)love(-ed).</kjv_def>
</entry></entries>`;

test( 'greekXmlEntries reads derivation, definitions and trailing notes', () => {
	const entries = greekXmlEntries( GREEK_XML );
	assert.deepEqual( entries.G1565, {
		derivation: 'from G1563;',
		strongs_def: 'that one (or (neuter) thing)',
		kjv_def: ':--he, it, the other (same). See also G3778.',
	} );
	assert.equal(
		entries.G25.derivation,
		'perhaps from ἄγαν (much) (or compare H5689);'
	);
} );

test( 'cleanEntry finds links only the XML text still has', () => {
	const word = greekXmlEntries( GREEK_XML ).G1565;
	const cleaned = cleanEntry(
		'G1565',
		{ roots: [ 'G1563', 'G3778' ] },
		word,
		dictionary
	);
	assert.deepEqual( cleaned.roots, [ 'G1563' ] );
	assert.deepEqual( cleaned.compare, [ 'G3778' ] );
} );

test( 'referenceKind carries a contrast to the end of its brackets', () => {
	const text =
		'of uncertain affinity; properly, right (by divine character; thus distinguished from G1342, which refers to statutes; from G2413, which denotes consecration; and from G40, which relates to purity), i.e. hallowed; from G4724';
	assert.equal( referenceKind( text, 'G2413' ), 'compare' );
	assert.equal( referenceKind( text, 'G40' ), 'compare' );
	// Outside the brackets the contrast no longer applies.
	assert.equal( referenceKind( text, 'G4724' ), 'root' );
} );

test( 'referenceKind reads "whereas" as a contrast', () => {
	const text =
		'to dispatch (from the subjective view, whereas (as a stronger form) refers to the objective point, and G4724 denotes the orderly motion)';
	assert.equal( referenceKind( text, 'G4724' ), 'compare' );
} );

test( 'cleanEntry drops numbers taken from verse references', () => {
	const cleaned = cleanEntry(
		'H5355',
		{ roots: [ 'H4', 'H19', 'H1', 'H14', 'H5352' ] },
		{ derivation: 'or נָקִיא; (Joel 4:19; Jonah 1:14), from H5352;' },
		{ ...dictionary, H4: {}, H14: {}, H19: {} }
	);
	assert.deepEqual( cleaned, { roots: [ 'H5352' ] } );
} );

test( 'cleanEntry drops verse numbers with a letter l for 1 and extra verses', () => {
	const cleaned = cleanEntry(
		'H4013',
		{ roots: [ 'H15', 'H2' ] },
		{
			derivation:
				'also (in plural) feminine (Daniel 11:l5) מִבְצָרָה; or (Ezra 1:1 (last time),2) כֹּרֶשׁ',
		},
		{ ...dictionary, H2: {}, H15: {} }
	);
	assert.deepEqual( cleaned, {} );
} );

test( 'cleanEntry drops numbers taken from list markers', () => {
	const cleaned = cleanEntry(
		'H4915',
		{ roots: [ 'H1', 'H2', 'H4910', 'H4911' ] },
		{ derivation: '(1) from H4910; (2) from H4911;' },
		{ ...dictionary, H2: {} }
	);
	assert.deepEqual( cleaned, { roots: [ 'H4910', 'H4911' ] } );
} );

test( 'cleanEntry restores a root where the text has a hole for its number', () => {
	const immanuel = cleanEntry(
		'H6005',
		{ roots: [ 'H5973', 'H410' ] },
		{
			derivation:
				'from H5973 (עִם) and with a pronominal suffix inserted;',
		},
		dictionary
	);
	assert.deepEqual( immanuel.roots, [ 'H5973', 'H410' ] );

	const qatar = cleanEntry(
		'H6999',
		{ roots: [ 'H7000' ] },
		{
			derivation:
				'a primitive root (identical with through the idea of fumigation);',
		},
		dictionary
	);
	assert.deepEqual( qatar.roots, [ 'H7000' ] );
} );

test( 'cleanEntry keeps an unmentioned link as related when there is no hole', () => {
	const cleaned = cleanEntry(
		'H1122',
		{ roots: [ 'H1129', 'H1' ] },
		{ derivation: 'from H1129 (בָּנָה); a son' },
		{ ...dictionary, H1129: {} }
	);
	assert.deepEqual( cleaned, { roots: [ 'H1129' ], related: [ 'H1' ] } );
} );

test( 'cleanEntry swaps a prefix when the text gives the other language', () => {
	const cleaned = cleanEntry(
		'G4460',
		{ roots: [ 'H4477' ] },
		{
			derivation: 'of Hebrew origin (H7343);',
			kjv_def: 'Rahab. See also G4477.',
		},
		{ ...dictionary, H4477: {}, H7343: {} }
	);
	assert.deepEqual( cleaned.compare, [ 'G4477' ] );
	assert.equal( cleaned.related, undefined );
} );

test( 'cleanEntry gives the same result on its own output for holes and verse numbers', () => {
	const dict = { ...dictionary, H4: {}, H14: {}, H19: {} };
	const cases = [
		[
			'H6005',
			{ roots: [ 'H5973', 'H410' ] },
			{
				derivation:
					'from H5973 (עִם) and with a pronominal suffix inserted;',
			},
		],
		[
			'H5355',
			{ roots: [ 'H4', 'H19', 'H1', 'H14', 'H5352' ] },
			{ derivation: 'or נָקִיא; (Joel 4:19; Jonah 1:14), from H5352;' },
		],
	];
	cases.forEach( ( [ id, entry, word ] ) => {
		const once = cleanEntry( id, entry, word, dict );
		assert.deepEqual( cleanEntry( id, once, word, dict ), once );
	} );
} );

test( 'cleanEntry drops numbers from verse references the text has cut short', () => {
	const dict = { ...dictionary, H50: {}, H2187: {}, H7716: {} };
	assert.deepEqual(
		cleanEntry(
			'H2089',
			{ roots: [ 'H7716', 'H1' ] },
			{ derivation: '(1 Samuel by permutation for H7716 (שֶׂה);' },
			dict
		),
		{ roots: [ 'H7716' ] }
	);
	assert.deepEqual(
		cleanEntry(
			'H2131',
			{ roots: [ 'H2187', 'H50' ] },
			{
				derivation:
					'(Isaiah 50: (feminine); and זִק; from H2187 (זָנַק);',
			},
			dict
		),
		{ roots: [ 'H2187' ] }
	);
} );

test( 'referenceKind reads "than" as compare', () => {
	assert.equal(
		referenceKind(
			'comparative of a derivative of the primary (to cut; more decisive than G2875',
			'G2875'
		),
		'compare'
	);
} );

test( 'cleanEntry drops a Greek link that is a typo of one of its roots', () => {
	const cleaned = cleanEntry(
		'G971',
		{ roots: [ 'G979' ] },
		{ derivation: 'from G970;' },
		{ ...dictionary, G970: {}, G979: {} }
	);
	assert.deepEqual( cleaned, { roots: [ 'G970' ] } );
} );

test( 'cleanEntry keeps a Hebrew link near a root, as the text may be the typo', () => {
	const cleaned = cleanEntry(
		'H3628',
		{ roots: [ 'H3607' ] },
		{
			derivation:
				'or כְּלוּא; from H3627 (כְּלִי) (compare H3608 (כֶּלֶא));',
		},
		{ ...dictionary, H3607: {}, H3608: {}, H3627: {} }
	);
	assert.deepEqual( cleaned.related, [ 'H3607' ] );
} );

const handChecked = {
	...dictionary,
	H251: {},
	H250: {},
	H1015: {},
	H1690: {},
	H1960: {},
	H4234: {},
	H4284: {},
	H5695: {},
	H5869: {},
	H5960: {},
	G1526: {},
	G1527: {},
};

test( 'cleanEntry files a link the text writes as a word by hand', () => {
	// Strong's has "(like H1)"; the dictionary text has "(like father)".
	const cleaned = cleanEntry(
		'H251',
		{ related: [ 'H1' ] },
		{
			derivation: 'a primitive word;',
			strongs_def: 'a brother (… resemblance (like father))',
		},
		handChecked
	);
	assert.deepEqual( cleaned, { compare: [ 'H1' ] } );
} );

test( 'cleanEntry puts a root the text writes as a word first', () => {
	// עַיִן is H5869, named before H5695.
	const cleaned = cleanEntry(
		'H5882',
		{ roots: [ 'H5695' ], related: [ 'H5869' ] },
		{ derivation: 'עַיִן and the dual of H5695 (עֵגֶל);' },
		handChecked
	);
	assert.deepEqual( cleaned.roots, [ 'H5869', 'H5695' ] );
	assert.equal( cleaned.related, undefined );
} );

test( "cleanEntry corrects a number Strong's itself mistypes", () => {
	// Diblathaim is from H1690 (fig cake), not H1960 (songs).
	const word = {
		derivation:
			'from the same as H5960 (עַלְמוֹן) and the dual of H1960 (הֻיְּדָה) (compare H1015 (בֵּית דִּבְלָתַיִם))',
	};
	const cleaned = cleanEntry(
		'H5963',
		{
			roots: [ 'H5960', 'H1960' ],
			compare: [ 'H1015' ],
			related: [ 'H1690' ],
		},
		word,
		handChecked
	);
	assert.deepEqual( cleaned, {
		roots: [ 'H5960', 'H1690' ],
		compare: [ 'H1015' ],
	} );
	assert.deepEqual(
		cleanEntry( 'H5963', cleaned, word, handChecked ),
		cleaned
	);
} );

test( 'cleanEntry corrects mistyped links in the old data', () => {
	// The Hebrew XML notes "number 250, corrected to 251".
	assert.deepEqual(
		cleanEntry(
			'H269',
			{ roots: [ 'H251' ], related: [ 'H250' ] },
			{ derivation: 'irregular feminine of H251 (אָח);' },
			handChecked
		),
		{ roots: [ 'H251' ] }
	);
	// The Greek XML's "See also" list has G1526, not G1527.
	assert.deepEqual(
		cleanEntry(
			'G1510',
			{ related: [ 'G1527' ] },
			{ derivation: 'a primary verb; See also G1526' },
			handChecked
		),
		{ compare: [ 'G1526' ] }
	);
} );

test( 'cleanEntry drops links in the old data that nothing supports', () => {
	const cleaned = cleanEntry(
		'H4246',
		{ roots: [ 'H4234' ], related: [ 'H4284' ] },
		{ derivation: 'feminine of H4234 (מָחוֹל);' },
		handChecked
	);
	assert.deepEqual( cleaned, { roots: [ 'H4234' ] } );
} );
