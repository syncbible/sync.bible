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
 * Each word's family is then the word at the top of its chain of first roots.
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
};

const COMPARE =
	/^(compare|comp|confer|cf|see|(differing|distinguished|borrowed)\b.*)$/i;
const AKIN = /^(akin|congener)$/i;
// "differing from X" contrasts X rather than deriving from it, so it is read
// as one cue before the plain "from" can match.
const CUES =
	/\b(compare|comp|confer|cf|see|akin|congener|(?:differing|distinguished|borrowed)(?:[\w ]{0,30}?)? from|from)\b/gi;
// A clause ends at a semicolon or a full stop, but not the one in "comp.".
const CLAUSE_END = /;|(?<!\bcomp)\.\s/g;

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

const kindAt = ( text, index, uncued, onlyCompared ) => {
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

	// Earlier runs may already have moved some links out of the roots.
	[
		...( entry.roots || [] ),
		...( entry.compare || [] ),
		...( entry.akin || [] ),
		...( entry.related || [] ),
	].forEach( ( raw ) => {
		const strongsNumber = resolve( raw );
		if (
			! strongsNumber ||
			strongsNumber === id ||
			placed.has( strongsNumber )
		) {
			return;
		}
		const alternatives = spellingsOf( strongsNumber, raw );
		const kind = referenceKind(
			text,
			strongsNumber,
			alternatives,
			( word.derivation || '' ).length
		);
		const bucket = kind === 'root' ? 'roots' : kind || 'related';
		placed.set( strongsNumber, bucket );
		spelling.set( strongsNumber, alternatives );
		buckets[ bucket ].push( strongsNumber );
	} );

	const derivation = word.derivation || '';
	for ( const [ raw ] of derivation.matchAll( /\b[GH]\d+\b/g ) ) {
		const strongsNumber = resolve( raw );
		if ( ! strongsNumber || strongsNumber === id ) {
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

	// Keep the order the entry mentions them in, so the first root is the
	// main one.
	const position = ( strongsNumber ) =>
		text.search(
			numberPattern( strongsNumber, spelling.get( strongsNumber ) )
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
 * @param {Object} entries { [ strongsNumber ]: { roots } }.
 * @return {Object} { [ strongsNumber ]: family }, where the family is the
 *                  word at the top of the chain of first roots. On a loop it
 *                  is the lowest-numbered word in the loop.
 */
export function computeFamilies( entries ) {
	const families = {};
	Object.keys( entries ).forEach( ( id ) => {
		const path = [];
		let current = id;
		while ( ! path.includes( current ) ) {
			path.push( current );
			const next = ( entries[ current ].roots || [] ).find(
				( root ) => entries[ root ]
			);
			if ( ! next ) {
				families[ id ] = current;
				return;
			}
			current = next;
		}
		families[ id ] = path
			.slice( path.indexOf( current ) )
			.sort( byNumber )[ 0 ];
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

	const cleaned = {};
	Object.entries( entries ).forEach( ( [ id, entry ] ) => {
		// Keys like "Hb" are counts of other markers, not words.
		cleaned[ id ] = parse( id )
			? cleanEntry( id, entry, dictionary[ id ], dictionary )
			: entry;
	} );

	const words = Object.fromEntries(
		Object.entries( cleaned ).filter( ( [ id ] ) => parse( id ) )
	);
	const families = computeFamilies( words );
	Object.keys( words ).forEach( ( id ) => {
		cleaned[ id ] = { family: families[ id ], ...cleaned[ id ] };
	} );

	writeFileSync( familiesPath, JSON.stringify( cleaned ) + '\n' );
};

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ).href ) {
	main();
}
