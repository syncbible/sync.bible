/**
 * Clean the roots in public/data/strongsObjectWithFamilies.json against the
 * text of public/data/strongsDictionary.json, then recompute each word's
 * family.
 *
 * Every stored root is checked against the word's Strong's entry:
 *
 * - "from X", "plural of X", "of Hebrew origin (X)" and the like stay in
 *   `roots`.
 * - "compare X", "see (also) X" and "confer X" move to `compare`.
 * - "akin to X" moves to `akin`.
 * - Roots the entry doesn't mention at all move to `related`.
 *
 * Broken numbers are repaired where the intended number is clear ("Hl6" is
 * H16, a Greek number past the end of Greek is the Hebrew one), words listed
 * as their own root are dropped, and roots the derivation names but the data
 * missed are added.
 *
 * Greek entries are read from scripts/data/strongsgreek.xml, Strong's Greek
 * dictionary in XML (CC0, https://github.com/morphgnt/strongs-dictionary-xml).
 * strongsDictionary.json was converted from it, but the conversion lost
 * numbers that sit outside its tagged fields, such as "See also G3778".
 *
 * The Hebrew text has the same kind of gaps in every digital copy ("identical
 * with  through the idea of…"), so a stored link that the text leaves a hole
 * for is kept as a root. Numbers that were picked up from verse references
 * ("(Joel 4:19)") or list markers ("(1)") are dropped.
 *
 * A few links are filed by hand, after checking them against the Strong's
 * XML: typos, numbers the text writes as words, and links nothing supports.
 *
 * Each word's family is then the word at the top of its chain of main roots:
 * its first root that isn't a prefix or suffix (see AFFIXES).
 *
 * Run with: node scripts/clean-strongs-roots.js
 */
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LAST_GREEK = 5624;

// Mistyped numbers that can't be worked out by rule, checked against Strong's.
const CORRECTIONS = {
	// ὀλιγόψυχος is from ὀλίγος and ψυχή (G5590).
	G3642: { G6590: 'G5590' },
	// The Greek XML's "See also" list has εἰσί (G1526), not G1527.
	G1510: { G1527: 'G1526' },
	// The Hebrew XML notes "number 250, corrected to 251".
	H269: { H250: 'H251' },
	// Strong's itself has H1960 (songs); Diblathaim is from H1690 (fig cake).
	H5963: { H1960: 'H1690' },
};

// Links the dictionary text writes as a word rather than a number, checked
// against the Hebrew XML (openscriptures/HebrewLexicon), and where they go.
const WRITTEN_AS_WORDS = {
	// "(like [H1])"
	H251: { H1: 'compare' },
	// "(like father)", as in H251.
	H517: { H1: 'compare' },
	// "(like father or brother)"
	H1121: { H1: 'compare', H251: 'compare' },
	// "עַיִן and the dual of [H5695]": עַיִן is H5869.
	H5882: { H5869: 'roots' },
	// "perhaps rather from [H7760]"
	H8034: { H7760: 'roots' },
};

// Links whose phrasing is too rare to be worth a rule, mostly words an entry
// names for how the word is used rather than where it comes from.
const READ_BY_HAND = {
	// "with H376 inserted", a longer form of the name.
	H1145: { H376: 'compare' },
	// "Hadar (i.e. Hadad, H1908) is his help; (i.e. Hadadezer, H1909)"
	H1928: { H1908: 'compare', H1909: 'compare' },
	// "(with H1004, a hospital)"
	H2669: { H1004: 'compare' },
	// "used … as a copula for the substantive verb (H1961)"
	H3426: { H1961: 'compare' },
	// "name of H4333", Mishael's Babylonian name.
	H4336: { H4333: 'compare' },
	// "understood as land (H776)"
	H4420: { H776: 'compare' },
	// "a gap; also H1187", Baal-peor.
	H6465: { H1187: 'compare' },
	// "the eve (G5610 being implied)"
	G2073: { G5610: 'compare' },
	// "used only (in the New Testament) before G3303"
	G2229: { G3303: 'compare' },
	// "the original form of (to bear; equivalent to G5342)": τάλαντον is
	// from an old form of φέρω.
	G5007: { G5342: 'roots' },
};

// Links in the old data that no copy of Strong's supports.
const UNSUPPORTED = {
	// Next to its real root, H4234.
	H4246: [ 'H4284' ],
	G2467: [ 'G1942' ],
};

// Words that compounds use as a prefix or suffix rather than as the word they
// are built on. A compound's family follows its first root that isn't one of
// these, so συγγενής (σύν + γένος) is in the family of γένος, not σύν. A word
// whose roots are all affixes (καθάπερ, κατά + περ) keeps its first root.
export const AFFIXES = new Set( [
	// Greek prepositions.
	'G303', // ἀνά
	'G473', // ἀντί
	'G575', // ἀπό
	'G1223', // διά
	'G1519', // εἰς
	'G1537', // ἐκ
	'G1722', // ἐν
	'G1909', // ἐπί
	'G2596', // κατά
	'G3326', // μετά
	'G3844', // παρά
	'G4012', // περί
	'G4253', // πρό
	'G4314', // πρός
	'G4862', // σύν
	'G5228', // ὑπέρ
	'G5259', // ὑπό
	// Greek inseparable prefixes.
	'G1', // ἀ- (negative, or of union)
	'G1418', // δυσ-
	'G2095', // εὐ-
	// Greek enclitic suffixes.
	'G1065', // -γε
	'G1161', // -δε
	'G4007', // -περ
	'G5037', // -τε
	// Hebrew negatives that begin names: Lo-ammi, Al-tashheth.
	'H408', // אַל
	'H3808', // לֹא
] );

// Phrases that set a word beside another rather than derive it from one:
// "in distinction from X", "(but not so precipitately as X)",
// "interchangeable with X", "intermediate between X and Y", "similar to X",
// "of similar name with X", "used as an alternate of X", "(from the margin
// for X)", a note on the reading rather than the derivation, comparisons of
// form or use ("formed like X", "(like X)", "equivalent to X", "as in X",
// "for alliteration with X", "by paronomasia with X") and notes on the
// phrases a word is used in ("(often in connection with X, Y)", "sometimes
// with X", "with or without X", "with the addition of X", "with ellipsis of
// X", "an adjunct of X"). A bare
// "the alternate of X" stays a root: "from the alternate of X" is one.
const SIDE_BY_SIDE =
	'in distinction from|but not|interchangeable|in connection with|like|(?<!an )equivalent to|as in|alliteration with|paronomasia with|(?:sometimes|also) with|with or without|with the addition of|ellipsis of|adjunct of|by interchange for|intermediate between|(?:of )?similar(?:ly)?(?: \\w+)? (?:with|to)|used as an alternate of|the margin for';
const COMPARE = new RegExp(
	`^(compare|comp|confer|cf|see|than|(differing|distinguished|borrowed)\\b.*|${ SIDE_BY_SIDE })$`,
	'i'
);
const AKIN = /^(akin|congener)$/i;
// "differing from X" contrasts X rather than deriving from it, so it is read
// as one cue before the plain "from" can match.
const CUES = new RegExp(
	`\\b(${ SIDE_BY_SIDE }|compare|comp|confer|cf|see|than|akin|congener|(?:differing|distinguished|borrowed)(?:[\\w ]{0,30}?)? from|from)\\b`,
	'gi'
);
// A clause ends at a semicolon or a full stop, but not the one in "comp.".
const CLAUSE_END = /;|(?<!\bcomp)\.\s/g;
// Words that contrast everything up to the end of their brackets:
// "(thus distinguished from X …; from Y …; and from Z …)", and "(the true
// pointing … seems to be that of X)", a note on the vowels.
const CONTRAST = /\b(differing|distinguished|whereas|pointing)\b/i;
// Where the text has lost a number: "identical with  through the idea",
// "from H5973 and  with a pronominal suffix".
const HOLE = /\b(?:with|and|to)\s+(?=(?:through|with|and)\b)/g;
// A bare number, allowing a letter l typed for 1 ("11:l5").
const BARE_NUMBER = /(?<!\w)[\dl]*\d[\dl]*(?!\w)|(?<![\w:])l\d+(?!\w)/g;

const parse = ( strongsNumber ) => {
	const match = strongsNumber.match( /^([GH])(\d+)$/ );
	return match ? [ match[ 1 ], parseInt( match[ 2 ], 10 ) ] : null;
};

const byNumber = ( a, b ) => {
	const [ pa, na ] = parse( a ) || [ a, 0 ];
	const [ pb, nb ] = parse( b ) || [ b, 0 ];
	return pa.localeCompare( pb ) || na - nb;
};

/**
 * @param {string} raw        A Strong's number as stored, perhaps mistyped.
 * @param {Object} dictionary strongsDictionary.
 * @return {?string} The number it stands for, or null if that isn't clear.
 */
export function normaliseNumber( raw, dictionary ) {
	const match = raw.match( /^([GH])([0-9lI]+)$/ );
	if ( ! match ) {
		return null;
	}
	const digits = String( parseInt( match[ 2 ].replace( /[lI]/g, '1' ), 10 ) );
	const candidate = match[ 1 ] + digits;
	if ( dictionary[ candidate ] ) {
		return candidate;
	}
	if ( match[ 1 ] === 'G' && Number( digits ) > LAST_GREEK ) {
		const hebrew = 'H' + digits;
		if ( dictionary[ hebrew ] ) {
			return hebrew;
		}
	}
	return null;
}

const numberPattern = ( strongsNumber, alternatives = [] ) => {
	const spellings = [ strongsNumber ]
		.concat( alternatives )
		.filter( Boolean )
		.map( ( spelling ) => {
			const parsed = parse( spelling );
			// A mistyped number like "Hl6" is matched as written.
			return parsed
				? `${ parsed[ 0 ] }0*${ parsed[ 1 ] }`
				: spelling.replace( /[^\w]/g, '\\$&' );
		} );
	return new RegExp( `\\b(?:${ spellings.join( '|' ) })\\b`, 'g' );
};

// The text from the outermost bracket still open at index, if any.
const openBrackets = ( text, index ) => {
	const opened = [];
	for ( let i = 0; i < index; i++ ) {
		if ( text[ i ] === '(' ) {
			opened.push( i );
		} else if ( text[ i ] === ')' ) {
			opened.pop();
		}
	}
	return opened.length ? text.slice( opened[ 0 ], index ) : '';
};

const kindAt = ( text, index, uncued, onlyCompared ) => {
	if ( CONTRAST.test( openBrackets( text, index ) ) ) {
		return 'compare';
	}
	let start = 0;
	for ( const end of text.slice( 0, index ).matchAll( CLAUSE_END ) ) {
		start = end.index + end[ 0 ].length;
	}
	const cues = [ ...text.slice( start, index ).matchAll( CUES ) ];
	const cue = cues.length ? cues[ cues.length - 1 ][ 1 ] : '';
	if ( COMPARE.test( cue ) ) {
		return 'compare';
	}
	if ( AKIN.test( cue ) ) {
		return 'akin';
	}
	if ( onlyCompared ) {
		return 'compare';
	}
	return cue ? 'root' : uncued;
};

/**
 * How a word's entry refers to another word.
 *
 * @param {string}  text          The entry's text.
 * @param {string}  strongsNumber The word referred to.
 * @param {string|string[]=} alternative Other spellings the text may use.
 * @param {number=}  derivationLength How much of the text is the derivation.
 *                                    Past it, a number only counts as a root
 *                                    after "from", and only in the first
 *                                    clause, which a derivation can run on
 *                                    into; otherwise it's compared.
 * @return {?string} 'root', 'compare', 'akin', or null if it isn't mentioned.
 *                   A word that is both derived from and compared is a root.
 */
export function referenceKind(
	text,
	strongsNumber,
	alternative,
	derivationLength = text.length
) {
	const firstClauseEnd = text.indexOf( ';', derivationLength );
	const definitionStart =
		firstClauseEnd === -1 ? text.length : firstClauseEnd;
	const kinds = [
		...text.matchAll( numberPattern( strongsNumber, alternative ) ),
	].map( ( match ) =>
		kindAt(
			text,
			match.index,
			match.index < derivationLength ? 'root' : 'compare',
			match.index > definitionStart
		)
	);
	if ( ! kinds.length ) {
		return null;
	}
	return [ 'root', 'akin', 'compare' ].find( ( kind ) =>
		kinds.includes( kind )
	);
}

// Whether two numbers in the same language differ by one digit typed,
// dropped, added or changed.
const isTypoOf = ( a, b ) => {
	if ( a[ 0 ] !== b[ 0 ] ) {
		return false;
	}
	const [ x, y ] = [ a.slice( 1 ), b.slice( 1 ) ].sort(
		( p, q ) => p.length - q.length
	);
	if ( y.length - x.length > 1 ) {
		return false;
	}
	if ( x.length === y.length ) {
		return [ ...x ].filter( ( digit, i ) => digit !== y[ i ] ).length === 1;
	}
	return [ ...y ].some(
		( digit, i ) => y.slice( 0, i ) + y.slice( i + 1 ) === x
	);
};

const toNumber = ( token ) => parseInt( token.replace( /l/g, '1' ), 10 );

/**
 * Numbers in the text that belong to verse references or list markers, so a
 * stored link made from one of them can be dropped.
 *
 * @param {string} text An entry's text.
 * @return {Set<number>} The numbers.
 */
const verseNumbers = ( text ) => {
	const numbers = new Set();
	const add = ( part ) =>
		[ ...part.matchAll( BARE_NUMBER ) ].forEach( ( [ token ] ) =>
			numbers.add( toNumber( token ) )
		);
	// Every number in a bracket that holds a chapter and verse, including
	// "(Ezra 1:1 (last time),2)".
	let depth = 0;
	let start = 0;
	for ( let i = 0; i < text.length; i++ ) {
		if ( text[ i ] === '(' && depth++ === 0 ) {
			start = i;
		} else if ( text[ i ] === ')' && depth > 0 && --depth === 0 ) {
			const group = text.slice( start, i + 1 );
			if ( /\d\s*:\s*[\dl]/.test( group ) ) {
				add( group );
			}
		}
	}
	// What's left of a reference the text has cut short: "(Isaiah 50:",
	// "(1 Samuel by permutation…".
	[
		...text.matchAll( /(?<!\w)([\dl]*\d[\dl]*)\s*:(?!-)/g ),
		...text.matchAll( /:\s*([\dl]*\d[\dl]*)(?!\w)/g ),
		...text.matchAll( /(?<!\w)([1-3])\s+(?=[A-Z][a-z])/g ),
	].forEach( ( match ) => numbers.add( toNumber( match[ 1 ] ) ) );
	// List markers like "(1)" and "[7]".
	[ ...text.matchAll( /[([](\d+)[)\]]/g ) ].forEach( ( match ) =>
		numbers.add( toNumber( match[ 1 ] ) )
	);
	return numbers;
};

const BOOKS =
	'Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi';
// The Hebrew text gives a verse's Hebrew numbering in brackets after the
// English ("Psalm 4:6 [7]"), and the conversion turned some of those into
// Strong's numbers: "(Psalm 4:6 (H7 (אֲבַד)))", "(Zechariah H12 (אַבְדָן))".
const VERSE_LINK = new RegExp(
	`(?:\\d\\s*:\\s*\\d+\\s*\\(|\\b(?:${ BOOKS })\\s+)([GH]\\d+)\\b`,
	'g'
);

/**
 * Strong's numbers in the text that were made from verse numbers.
 *
 * @param {string} text An entry's text.
 * @return {Set<string>} The numbers, as written.
 */
export const verseLinks = ( text ) =>
	new Set(
		[ ...text.matchAll( VERSE_LINK ) ].map( ( match ) => match[ 1 ] )
	);

const plainText = ( xml ) =>
	xml
		.replace(
			/<strongsref language="(GREEK|HEBREW)" strongs="0*(\d+)"\s*\/>/g,
			( match, language, number ) =>
				( language === 'GREEK' ? 'G' : 'H' ) + number
		)
		.replace( /<greek [^>]*unicode="([^"]*)"[^>]*\/>/g, '$1' )
		.replace( /<[^>]+>/g, ' ' )
		.replace( /\s+/g, ' ' )
		.trim();

/**
 * Read Strong's Greek dictionary in XML into the same fields as
 * strongsDictionary.json, keeping any notes after the KJV definition.
 *
 * @param {string} xml The text of strongsgreek.xml.
 * @return {Object} { [ strongsNumber ]: { derivation, strongs_def, kjv_def } }.
 */
export function greekXmlEntries( xml ) {
	const entries = {};
	for ( const [ , number, body ] of xml.matchAll(
		/<entry strongs="0*(\d+)">([\s\S]*?)<\/entry>/g
	) ) {
		const field = ( name ) => {
			const match = body.match(
				new RegExp( `<${ name }>([\\s\\S]*?)</${ name }>` )
			);
			return match ? plainText( match[ 1 ] ) : '';
		};
		const lastField = Math.max(
			...[ 'strongs_derivation', 'strongs_def', 'kjv_def' ].map(
				( name ) => {
					const end = body.lastIndexOf( `</${ name }>` );
					return end === -1 ? -1 : end + name.length + 3;
				}
			)
		);
		const notes =
			lastField === -1 ? '' : plainText( body.slice( lastField ) );
		const word = {
			derivation: field( 'strongs_derivation' ),
			strongs_def: field( 'strongs_def' ),
			kjv_def: [ field( 'kjv_def' ), notes ]
				.filter( Boolean )
				.join( ' ' ),
		};
		entries[ 'G' + number ] = Object.fromEntries(
			Object.entries( word ).filter( ( [ , value ] ) => value )
		);
	}
	return entries;
}

/**
 * @param {string} id         The word's Strong's number.
 * @param {Object} entry      Its entry in strongsObjectWithFamilies.
 * @param {Object} word       Its entry in strongsDictionary.
 * @param {Object} dictionary strongsDictionary.
 * @return {Object} { roots, compare, akin, related, count }, without empty
 *                  lists and without a family.
 */
export function cleanEntry( id, entry, word = {}, dictionary ) {
	const text = [ word.derivation, word.strongs_def, word.kjv_def ]
		.filter( Boolean )
		.join( ' ' );
	const buckets = { roots: [], compare: [], akin: [], related: [] };
	const placed = new Map();
	const spelling = new Map();
	const corrections = CORRECTIONS[ id ] || {};
	const resolve = ( raw ) =>
		corrections[ raw ] || normaliseNumber( raw, dictionary );
	// Every way the text might write a number, so a second run over already
	// repaired numbers still finds them.
	const spellingsOf = ( strongsNumber, raw ) => {
		const [ prefix, number ] = parse( strongsNumber );
		return [
			raw !== strongsNumber && raw,
			...Object.keys( corrections ).filter(
				( typo ) => corrections[ typo ] === strongsNumber
			),
			prefix === 'H' && number > LAST_GREEK && 'G' + number,
		].filter( Boolean );
	};

	const verses = verseNumbers( text );
	const fromVerses = verseLinks( text );
	const holes = [ ...( word.derivation || '' ).matchAll( HOLE ) ].map(
		( match ) => match.index + match[ 0 ].length
	);
	const holePosition = new Map();

	// Earlier runs may already have moved some links out of the roots.
	[
		...( entry.roots || [] ),
		...( entry.compare || [] ),
		...( entry.akin || [] ),
		...( entry.related || [] ),
	].forEach( ( raw ) => {
		let strongsNumber = resolve( raw );
		if (
			! strongsNumber ||
			fromVerses.has( raw ) ||
			strongsNumber === id ||
			placed.has( strongsNumber ) ||
			UNSUPPORTED[ id ]?.includes( strongsNumber )
		) {
			return;
		}
		const writtenAsWord =
			WRITTEN_AS_WORDS[ id ]?.[ strongsNumber ] ||
			READ_BY_HAND[ id ]?.[ strongsNumber ];
		if ( writtenAsWord ) {
			placed.set( strongsNumber, writtenAsWord );
			spelling.set( strongsNumber, [] );
			buckets[ writtenAsWord ].push( strongsNumber );
			return;
		}
		const kindOf = ( number, alternatives ) =>
			referenceKind(
				text,
				number,
				alternatives,
				( word.derivation || '' ).length
			);
		let alternatives = spellingsOf( strongsNumber, raw );
		let kind = kindOf( strongsNumber, alternatives );

		if ( ! kind ) {
			// The text may give the same number in the other language.
			const [ prefix, number ] = parse( strongsNumber );
			const other = ( prefix === 'G' ? 'H' : 'G' ) + number;
			if ( dictionary[ other ] && kindOf( other ) ) {
				if ( other === id || placed.has( other ) ) {
					return;
				}
				strongsNumber = other;
				alternatives = [];
				kind = kindOf( other );
			}
		}

		if ( ! kind ) {
			if ( verses.has( parse( strongsNumber )[ 1 ] ) ) {
				return;
			}
			if ( holes.length ) {
				kind = 'root';
				holePosition.set( strongsNumber, holes.shift() );
			}
		}

		const bucket = kind === 'root' ? 'roots' : kind || 'related';
		placed.set( strongsNumber, bucket );
		spelling.set( strongsNumber, alternatives );
		buckets[ bucket ].push( strongsNumber );
	} );

	const derivation = word.derivation || '';
	for ( const [ raw ] of derivation.matchAll( /\b[GH]\d+\b/g ) ) {
		const strongsNumber = resolve( raw );
		if (
			! strongsNumber ||
			strongsNumber === id ||
			fromVerses.has( raw )
		) {
			continue;
		}
		const alternatives = spellingsOf( strongsNumber, raw );
		if (
			! placed.has( strongsNumber ) &&
			referenceKind( derivation, strongsNumber, alternatives ) === 'root'
		) {
			placed.set( strongsNumber, 'roots' );
			spelling.set( strongsNumber, alternatives );
			buckets.roots.push( strongsNumber );
		}
	}

	// The proofread Greek text corrects some stored numbers by a digit
	// (G979 for G970). The corrected one is now a root; the typo is dropped.
	if ( id.startsWith( 'G' ) ) {
		buckets.related = buckets.related.filter(
			( link ) =>
				! buckets.roots.some( ( root ) => isTypoOf( link, root ) )
		);
	}

	// Keep the order the entry mentions them in, so the first root is the
	// main one.
	const position = ( strongsNumber ) =>
		holePosition.has( strongsNumber )
			? holePosition.get( strongsNumber )
			: text.search(
					numberPattern(
						strongsNumber,
						spelling.get( strongsNumber )
					)
			  );
	[ 'roots', 'compare', 'akin' ].forEach( ( bucket ) =>
		buckets[ bucket ].sort( ( a, b ) => position( a ) - position( b ) )
	);

	const cleaned = {};
	Object.entries( buckets ).forEach( ( [ bucket, list ] ) => {
		if ( list.length ) {
			cleaned[ bucket ] = list;
		}
	} );
	if ( entry.count !== undefined ) {
		cleaned.count = entry.count;
	}
	return cleaned;
}

/**
 * Whether Strong's calls a word primitive ("a primitive root", "a primary
 * verb"), so it heads its family even where a loop leads back to it.
 *
 * @param {Object=} word The word's Strong's entry.
 * @return {boolean} Whether it is primitive.
 */
export function isPrimitive( word ) {
	return /^[\s;]*(?:a )?(?:primitive|primary)\b/i.test(
		word?.derivation || ''
	);
}

/**
 * @param {Object}    entries   { [ strongsNumber ]: { roots } }.
 * @param {Function=} primitive Whether a word is primitive.
 * @param {Function=} isAffix   Whether a word is a prefix or suffix, which a
 *                              compound's family doesn't follow while it has
 *                              another root.
 * @return {Object} { [ strongsNumber ]: family }, where the family is the
 *                  word at the top of the chain of main roots: each word's
 *                  first root that isn't an affix, or its first root if all
 *                  are. On a loop,
 *                  such as a primitive root "used only as denominative from"
 *                  a noun that is itself from the root, it is the
 *                  lowest-numbered primitive word in the loop, or the
 *                  lowest-numbered word if none is primitive.
 */
export function computeFamilies(
	entries,
	primitive = () => false,
	isAffix = () => false
) {
	const families = {};
	Object.keys( entries ).forEach( ( id ) => {
		const path = [];
		let current = id;
		while ( ! path.includes( current ) ) {
			path.push( current );
			const roots = ( entries[ current ].roots || [] ).filter(
				( root ) => entries[ root ]
			);
			const next =
				roots.find( ( root ) => ! isAffix( root ) ) || roots[ 0 ];
			if ( ! next ) {
				families[ id ] = current;
				return;
			}
			current = next;
		}
		const loop = path.slice( path.indexOf( current ) ).sort( byNumber );
		families[ id ] = loop.find( primitive ) || loop[ 0 ];
	} );
	return families;
}

const main = () => {
	const data = ( name ) =>
		fileURLToPath(
			new URL( `../public/data/${ name }.json`, import.meta.url )
		);
	const familiesPath = data( 'strongsObjectWithFamilies' );
	const entries = JSON.parse( readFileSync( familiesPath, 'utf8' ) );
	const dictionary = JSON.parse(
		readFileSync( data( 'strongsDictionary' ), 'utf8' )
	);
	const greek = greekXmlEntries(
		readFileSync(
			fileURLToPath(
				new URL( './data/strongsgreek.xml', import.meta.url )
			),
			'utf8'
		)
	);

	const cleaned = {};
	Object.entries( entries ).forEach( ( [ id, entry ] ) => {
		// Keys like "Hb" are counts of other markers, not words.
		cleaned[ id ] = parse( id )
			? cleanEntry(
					id,
					entry,
					greek[ id ] || dictionary[ id ],
					dictionary
			  )
			: entry;
	} );

	const words = Object.fromEntries(
		Object.entries( cleaned ).filter( ( [ id ] ) => parse( id ) )
	);
	const families = computeFamilies(
		words,
		( id ) => isPrimitive( greek[ id ] || dictionary[ id ] ),
		( id ) => AFFIXES.has( id )
	);
	Object.keys( words ).forEach( ( id ) => {
		cleaned[ id ] = { family: families[ id ], ...cleaned[ id ] };
	} );

	writeFileSync( familiesPath, JSON.stringify( cleaned ) + '\n' );
};

if (
	process.argv[ 1 ] &&
	import.meta.url === pathToFileURL( process.argv[ 1 ] ).href
) {
	main();
}
