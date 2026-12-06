// Internal
import stripPointing from './strip-pointing.js';

/**
 * Word tree
 *
 * Builds a "word tree" (a branching concordance) for a Strong's number: every
 * place the word is used is lined up on the word itself, and the words that
 * follow (or precede) it are merged into branches wherever they are the same.
 * Common phrases end up as thick branches; one-off uses end up as leaves.
 */

// Punctuation that ends a phrase. Includes the Greek ano teleia and the
// Hebrew sof pasuq.
const SENTENCE_END = /[.?!;:·׃]$/;
const PUNCTUATION_ONLY = /^[\s.,;:!?·׃'"“”‘’()[\]{}\-–—]+$/;

// Stop branches from growing forever in very long verses.
const MAX_TOKENS = 12;

const ORIGINAL_SCRIPT = /[Ͱ-Ͽἀ-῿֐-׿]/;

// Pointing and accents are removed from the original languages (as elsewhere
// in sync.bible), but left alone in translations.
const cleanText = ( text ) => {
	let clean = String( text );
	if ( ORIGINAL_SCRIPT.test( clean ) ) {
		clean = stripPointing( clean ).normalize( 'NFC' );
	}
	return clean.replace( /\//g, '' ).trim();
};

const keyFor = ( text ) =>
	text
		.toLowerCase()
		.replace( /[.,;:!?·׃'"“”‘’()[\]{}]/g, '' )
		.trim() || text;

const getLemmas = ( word ) =>
	( word && word[ 1 ] && word[ 1 ].split( / |\/|&/ ) ) || [];

/**
 * Turn a run of verse entries into a flat list of tokens. Each entry in the
 * data can be a phrase ("and the earth") so we split it into single words, so
 * that branches merge on words rather than on whole phrases.
 */
const tokenise = ( entries ) => {
	const tokens = [];
	entries.forEach( ( entry ) => {
		const text = cleanText( entry[ 0 ] );
		if ( ! text ) {
			return;
		}
		// Punctuation sticks to the word before it, so that it doesn't get a
		// branch of its own.
		if ( PUNCTUATION_ONLY.test( text ) ) {
			if ( tokens.length ) {
				tokens[ tokens.length - 1 ] += text;
			}
			return;
		}
		text.split( /\s+/ ).forEach( ( part ) => tokens.push( part ) );
	} );
	return tokens;
};

const afterTokens = ( verse, index ) => {
	const tokens = [];
	for ( const token of tokenise( verse.slice( index + 1 ) ) ) {
		tokens.push( token );
		if ( SENTENCE_END.test( token ) || tokens.length >= MAX_TOKENS ) {
			break;
		}
	}
	return tokens;
};

const beforeTokens = ( verse, index ) => {
	const tokens = [];
	const all = tokenise( verse.slice( 0, index ) ).reverse();
	for ( const token of all ) {
		// Stop at the end of the previous sentence, without including it.
		if ( SENTENCE_END.test( token ) || tokens.length >= MAX_TOKENS ) {
			break;
		}
		tokens.push( token );
	}
	return tokens;
};

const createNode = ( text ) => ( {
	text,
	count: 0,
	references: [],
	// Uses whose phrase stops at this node.
	ends: [],
	children: new Map(),
} );

const insert = ( node, tokens, reference ) => {
	let current = node;
	tokens.forEach( ( token ) => {
		const key = keyFor( token );
		if ( ! current.children.has( key ) ) {
			current.children.set( key, createNode( token ) );
		} else if ( current.children.get( key ).text !== token ) {
			// Merged uses differ in punctuation or case: show the plain word.
			current.children.get( key ).text = key;
		}
		current = current.children.get( key );
		current.count++;
		current.references.push( reference );
	} );
	current.ends.push( reference );
};

// `a` is the text nearer the root, `b` the text of the child being merged in.
// Reading 'before' the word, the child comes earlier in the verse.
const joinText = ( a, b, reverse ) => ( reverse ? b + ' ' + a : a + ' ' + b );

/**
 * Merge chains of nodes that never branch into one node, so that
 * "of God which is in Christ Jesus" is drawn as one label instead of seven.
 * Also converts the children Maps into arrays sorted by count.
 */
const compress = ( node, reverse ) => {
	while ( node.children.size === 1 ) {
		const [ only ] = node.children.values();
		if ( only.count !== node.count ) {
			break;
		}
		node.text = joinText( node.text, only.text, reverse );
		node.children = only.children;
		node.ends = only.ends;
	}

	const children = [ ...node.children.values() ]
		.map( ( child ) => compress( child, reverse ) )
		.sort(
			( a, b ) => b.count - a.count || a.text.localeCompare( b.text )
		);

	return {
		text: node.text,
		count: node.count,
		references: node.references,
		ends: node.ends,
		children,
	};
};

/**
 * @param {Array}  results       Search results: [ { reference: 'John.3.16', word } ].
 * @param {Object} versionData   The data for the version: book → chapter → verse → words.
 * @param {string} strongsNumber The Strong's number the results are for.
 * @param {string} direction     'after' or 'before'.
 * @return {Object} Root node: { text, count, references, children }.
 */
export const buildWordTree = (
	results,
	versionData,
	strongsNumber,
	direction = 'after'
) => {
	const reverse = direction === 'before';
	const root = createNode( strongsNumber );

	if ( ! Array.isArray( results ) || ! versionData ) {
		return compress( root, reverse );
	}

	// A verse that uses the word twice appears twice in the results, so keep
	// track of which uses we have already placed.
	const used = new Map();

	results.forEach( ( result ) => {
		const [ book, chapter, verseNumber ] = result.reference.split( '.' );
		const verse = versionData[ book ]?.[ chapter - 1 ]?.[ verseNumber - 1 ];
		if ( ! Array.isArray( verse ) ) {
			return;
		}

		let index = verse.indexOf( result.word );
		if ( index === -1 ) {
			const skip = used.get( result.reference ) ?? -1;
			index = verse.findIndex(
				( word, i ) =>
					i > skip && getLemmas( word ).indexOf( strongsNumber ) > -1
			);
		}
		if ( index === -1 ) {
			return;
		}
		used.set( result.reference, index );

		const reference = {
			book,
			chapter: parseInt( chapter, 10 ),
			verse: parseInt( verseNumber, 10 ),
		};
		// The translated word itself is the first level; leave its
		// punctuation to the branches.
		const word = keyFor( cleanText( verse[ index ][ 0 ] ) );
		const context = reverse
			? beforeTokens( verse, index )
			: afterTokens( verse, index );

		root.count++;
		root.references.push( reference );
		insert( root, [ word, ...context ], reference );
	} );

	// Don't merge the root (the Strong's number) into its first child: the
	// first level shows how the word is translated.
	const children = [ ...root.children.values() ]
		.map( ( child ) => compress( child, reverse ) )
		.sort(
			( a, b ) => b.count - a.count || a.text.localeCompare( b.text )
		);

	return {
		text: root.text,
		count: root.count,
		references: root.references,
		children,
	};
};
