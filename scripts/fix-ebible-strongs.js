/**
 * Fix the Strong's numbers in Bibles converted from eBible's machine-tagged
 * modules, without guessing any.
 *
 * eBible's current modules for many English, Spanish and French Bibles were
 * tagged by machine, and the tagging lost every Strong's number below 1000:
 * not one word in them is tagged H1–H999 or G1–G999. That takes out some of
 * the commonest words (God is H430, said H559, him G846, love G25), and the
 * words that should have had those numbers were given a nearby word's number
 * instead, so "God" in Genesis 1:1 is tagged "heavens" (H8064).
 *
 * Where an older, correctly tagged copy of the same translation exists, its
 * tags are copied onto the current text:
 *
 *   node scripts/fix-ebible-strongs.js --from <old copy.json> <version>
 *
 * - Each verse is matched with the old verse whose words are most alike, at
 *   the same number or up to three verses either side in the same chapter
 *   (the old NET dropped some verses, so the rest were numbered wrongly).
 * - The two verses' words are lined up (longest common subsequence). A word
 *   found in both takes the old word's tag; any other word is left untagged.
 * - Where the old copy tags a phrase ("the earth." H776), the matching words
 *   are kept together as one phrase with that tag, as the old copy had them.
 *
 * Where there is no good copy, the numbers are removed:
 *
 *   node scripts/fix-ebible-strongs.js --strip <version> ...
 *
 * Only the tags change, never the text. Anything in a tag that isn't a
 * Strong's number (like NET's "dvnNm") is kept.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const BIBLES = new URL( '../public/bibles/', import.meta.url );
// Verses whose words are less alike than this aren't the same verse.
const SAME_VERSE = 0.5;
const SEARCH = 3;

// Also run together, as in "H4484H4484H8625".
const STRONGS = /^(?:[HG]\d+[a-z]?)+$/i;

/** "H0430" and "h430" are both H430. Anything else is null. */
export function normaliseStrongs( value ) {
	const match = /^([HG])0*(\d+[a-z]?)$/i.exec( value );
	return match ? match[ 1 ].toUpperCase() + match[ 2 ] : null;
}

/** Lower case, without punctuation or a possessive ’s. */
export function normaliseWord( text ) {
	return text
		.toLowerCase()
		.replace( /[’‘]/g, "'" )
		.replace( /'s$/, '' )
		.replace( /[^\p{L}\p{N}]+/gu, '' );
}

function isWordToken( token ) {
	return Array.isArray( token ) && typeof token[ 0 ] === 'string';
}

/** The token's lemma field split into Strong's numbers and anything else. */
function lemmaParts( token ) {
	const parts =
		typeof token[ 1 ] === 'string' ? token[ 1 ].split( /\s+/ ) : [];
	return {
		strongs: parts.filter( ( part ) => STRONGS.test( part ) ),
		others: parts.filter( ( part ) => part && ! STRONGS.test( part ) ),
	};
}

/** The token with its Strong's numbers replaced. */
export function withStrongs( token, strongs ) {
	const [ text, , ...rest ] = token;
	const lemma = [ ...lemmaParts( token ).others, ...strongs ].join( ' ' );
	if ( ! lemma && ! rest.some( ( value ) => value !== null ) ) {
		return [ text ];
	}
	return [ text, lemma || null, ...rest ];
}

/** Strip a verse's Strong's numbers, keeping its text and tokens. */
export function stripVerse( verse ) {
	if ( ! Array.isArray( verse ) ) {
		return verse;
	}
	return verse.map( ( token ) =>
		isWordToken( token ) ? withStrongs( token, [] ) : token
	);
}

/**
 * The words of the old verse, each with the index of the phrase (token) it
 * came from and that phrase's Strong's numbers.
 */
export function oldWords( verse ) {
	const words = [];
	if ( ! Array.isArray( verse ) ) {
		return words;
	}
	verse.forEach( ( token, phrase ) => {
		if ( ! isWordToken( token ) ) {
			return;
		}
		const strongs = lemmaParts( token )
			.strongs.map( normaliseStrongs )
			.filter( Boolean );
		for ( const piece of token[ 0 ].split( /\s+/ ) ) {
			const word = normaliseWord( piece );
			if ( word ) {
				words.push( { word, phrase, strongs } );
			}
		}
	} );
	return words;
}

/** Pairs of indexes of the words the two lists share, in order. */
export function lineUp( a, b ) {
	const cols = b.length + 1;
	const table = new Uint16Array( ( a.length + 1 ) * cols );
	for ( let i = a.length - 1; i >= 0; i-- ) {
		for ( let j = b.length - 1; j >= 0; j-- ) {
			table[ i * cols + j ] =
				a[ i ] === b[ j ]
					? table[ ( i + 1 ) * cols + j + 1 ] + 1
					: Math.max(
							table[ ( i + 1 ) * cols + j ],
							table[ i * cols + j + 1 ]
					  );
		}
	}
	const pairs = [];
	let i = 0;
	let j = 0;
	while ( i < a.length && j < b.length ) {
		if ( a[ i ] === b[ j ] ) {
			pairs.push( [ i++, j++ ] );
		} else if (
			table[ ( i + 1 ) * cols + j ] >= table[ i * cols + j + 1 ]
		) {
			i++;
		} else {
			j++;
		}
	}
	return pairs;
}

export function likeness( a, b ) {
	if ( ! a.length || ! b.length ) {
		return 0;
	}
	return ( 2 * lineUp( a, b ).length ) / ( a.length + b.length );
}

/**
 * The current verse as one token per word, untagged. Tokens holding several
 * words ("God said,") are split so each word can take its own tag.
 */
function splitVerse( verse ) {
	const tokens = [];
	for ( const token of verse ) {
		if ( ! isWordToken( token ) ) {
			tokens.push( token );
			continue;
		}
		const pieces = token[ 0 ].trim().split( /\s+/ );
		if ( pieces.length > 1 && token.length === 1 ) {
			pieces.forEach( ( piece ) => tokens.push( [ piece ] ) );
		} else {
			tokens.push( withStrongs( token, [] ) );
		}
	}
	return tokens;
}

function verseWords( tokens ) {
	const words = [];
	tokens.forEach( ( token, index ) => {
		if ( isWordToken( token ) ) {
			const word = normaliseWord( token[ 0 ] );
			if ( word ) {
				words.push( { word, index } );
			}
		}
	} );
	return words;
}

/**
 * Tag the current verse from the matching old verse. Words of one old phrase
 * that sit next to each other are joined back into one phrase.
 */
export function transferVerse( verse, old ) {
	const tokens = splitVerse( verse );
	const current = verseWords( tokens );
	const pairs = lineUp(
		current.map( ( { word } ) => word ),
		old.map( ( { word } ) => word )
	);
	// Which old phrase each current token's word was matched with.
	const phraseOf = new Map();
	for ( const [ i, j ] of pairs ) {
		if ( old[ j ].strongs.length ) {
			phraseOf.set( current[ i ].index, old[ j ] );
		}
	}
	const result = [];
	for ( let index = 0; index < tokens.length; index++ ) {
		const match = phraseOf.get( index );
		if ( ! match ) {
			result.push( tokens[ index ] );
			continue;
		}
		let text = tokens[ index ][ 0 ];
		for (;;) {
			// Punctuation between two words of the phrase ("son, whom") joins it.
			let next = index + 1;
			let between = '';
			while (
				next < tokens.length &&
				isWordToken( tokens[ next ] ) &&
				! normaliseWord( tokens[ next ][ 0 ] ) &&
				! phraseOf.has( next )
			) {
				between += tokens[ next++ ][ 0 ];
			}
			if ( phraseOf.get( next )?.phrase !== match.phrase ) {
				break;
			}
			text += between + ' ' + tokens[ next ][ 0 ];
			index = next;
		}
		result.push(
			withStrongs(
				[ text, ...tokens[ index ].slice( 1 ) ],
				match.strongs
			)
		);
	}
	return { verse: result, matched: pairs.length, words: current.length };
}

export function transferBible( bible, oldBible ) {
	let matched = 0;
	let words = 0;
	let unmatchedVerses = 0;
	for ( const [ book, chapters ] of Object.entries( bible.books ) ) {
		chapters.forEach( ( verses, chapter ) => {
			const oldVerses = ( oldBible.books[ book ]?.[ chapter ] ?? [] ).map(
				oldWords
			);
			verses.forEach( ( verse, index ) => {
				verses[ index ] = stripVerse( verse );
				if ( ! Array.isArray( verse ) ) {
					return;
				}
				const mine = verseWords( splitVerse( verse ) ).map(
					( { word } ) => word
				);
				if ( ! mine.length ) {
					return;
				}
				words += mine.length;
				let best = null;
				let bestLikeness = SAME_VERSE;
				for (
					let other = Math.max( 0, index - SEARCH );
					other <= Math.min( oldVerses.length - 1, index + SEARCH );
					other++
				) {
					const value = likeness(
						mine,
						oldVerses[ other ].map( ( { word } ) => word )
					);
					// Prefer the same verse number when it's as good.
					if (
						value > bestLikeness ||
						( value === bestLikeness && other === index )
					) {
						best = other;
						bestLikeness = value;
					}
				}
				if ( best === null ) {
					unmatchedVerses++;
					return;
				}
				const result = transferVerse( verse, oldVerses[ best ] );
				verses[ index ] = result.verse;
				matched += result.matched;
			} );
		} );
	}
	return { matched, words, unmatchedVerses };
}

export function stripBible( bible ) {
	for ( const chapters of Object.values( bible.books ) ) {
		for ( const verses of chapters ) {
			verses.forEach( ( verse, index ) => {
				verses[ index ] = stripVerse( verse );
			} );
		}
	}
	return bible;
}

function load( version ) {
	return JSON.parse( readFileSync( new URL( `${ version }.json`, BIBLES ) ) );
}

function save( version, bible ) {
	writeFileSync(
		new URL( `${ version }.json`, BIBLES ),
		JSON.stringify( bible )
	);
}

function main( args ) {
	if ( args[ 0 ] === '--from' && args.length === 3 ) {
		const [ , oldPath, version ] = args;
		const bible = load( version );
		const { matched, words, unmatchedVerses } = transferBible(
			bible,
			JSON.parse( readFileSync( oldPath ) )
		);
		save( version, bible );
		console.log(
			`${ version }: ${ matched } of ${ words } words (${ (
				( 100 * matched ) /
				words
			).toFixed( 1 ) }%) found in the old copy; ` +
				`${ unmatchedVerses } verses had no matching old verse.`
		);
		return;
	}
	if ( args[ 0 ] === '--strip' && args.length > 1 ) {
		for ( const version of args.slice( 1 ) ) {
			save( version, stripBible( load( version ) ) );
			console.log( `${ version }: Strong's numbers removed` );
		}
		return;
	}
	console.error(
		'Usage: node scripts/fix-ebible-strongs.js --from <old copy.json> <version>\n' +
			'       node scripts/fix-ebible-strongs.js --strip <version> ...'
	);
	process.exit( 1 );
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	main( process.argv.slice( 2 ) );
}
