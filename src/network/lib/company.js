// Which words keep company: those that are in the same verses more often than
// they would be by chance.

// How many verses two words have to share for it to mean anything.
export const LEAST_TOGETHER = 4;
// How many of its strongest links each word brings to the network. More make
// a tangle.
export const MOST_LINKS = 3;

const isStronger = ( a, b ) => b.strength - a.strength;

/**
 * Find the pairs of words that keep company, in one language. It takes a
 * moment, so once for each.
 *
 * Their strength is the log-likelihood ratio that's often used for this (Dunning,
 * 1993), without its smaller terms. Counting verses alone would give the
 * commonest words, and dividing by how many are expected would give the rarest.
 *
 * @param {Object} words        From getWords.
 * @param {Object} usualEnglish The usual English for each number. Words with
 *                              capitals are names, or God's, so they're left
 *                              out.
 * @param {string} language     H for Hebrew, or G for Greek.
 * @return {Array} { a, b, together, strength } for each pair, strongest first,
 *                 where together is how many verses they share.
 */
export function getCompany( words, usualEnglish, language ) {
	const isIncluded = ( strongs ) =>
		strongs.startsWith( language ) &&
		usualEnglish[ strongs ] &&
		! /[A-Z]/.test( usualEnglish[ strongs ] );
	const counts = new Map();
	let verseCount = 0;
	words.wordsAt.forEach( ( all ) => {
		if ( ! all[ 0 ].startsWith( language ) ) {
			return;
		}
		verseCount++;
		const inVerse = all.filter( isIncluded ).sort();
		inVerse.forEach( ( a, index ) => {
			for ( let other = index + 1; other < inVerse.length; other++ ) {
				const key = `${ a } ${ inVerse[ other ] }`;
				counts.set( key, ( counts.get( key ) || 0 ) + 1 );
			}
		} );
	} );
	const pairs = [];
	counts.forEach( ( together, key ) => {
		if ( together < LEAST_TOGETHER ) {
			return;
		}
		const [ a, b ] = key.split( ' ' );
		const expected =
			( words.versesWith.get( a ).length *
				words.versesWith.get( b ).length ) /
			verseCount;
		if ( together > expected ) {
			const strength =
				2 *
				( together * Math.log( together / expected ) -
					( together - expected ) );
			pairs.push( { a, b, together, strength } );
		}
	} );
	return pairs.sort( isStronger );
}

/**
 * @param {Array}  pairs   From getCompany.
 * @param {string} strongs A word.
 * @param {number} count   The most to find.
 * @return {Array} { strongs, together, strength } for each word it keeps
 *                 company with, strongest first.
 */
export const getCompanions = ( pairs, strongs, count ) =>
	pairs
		.filter( ( { a, b } ) => a === strongs || b === strongs )
		.slice( 0, count )
		.map( ( { a, b, together, strength } ) => ( {
			strongs: a === strongs ? b : a,
			together,
			strength,
		} ) );

/**
 * @param {Object} words From getWords.
 * @param {string} a     A word.
 * @param {string} b     Another.
 * @return {string[]} The ids of the verses with both, in Bible order.
 */
export function getVersesTogether( words, a, b ) {
	const others = new Set( words.versesWith.get( b ) );
	return ( words.versesWith.get( a ) || [] ).filter( ( id ) =>
		others.has( id )
	);
}

// The strongest few links of each word, among those in the network.
const getStrongest = ( pairs, nodes ) => {
	const linkCounts = new Map( nodes.map( ( strongs ) => [ strongs, 0 ] ) );
	return pairs.filter( ( { a, b } ) => {
		if ( ! linkCounts.has( a ) || ! linkCounts.has( b ) ) {
			return false;
		}
		const counts = [ linkCounts.get( a ), linkCounts.get( b ) ];
		linkCounts.set( a, counts[ 0 ] + 1 );
		linkCounts.set( b, counts[ 1 ] + 1 );
		return Math.min( ...counts ) < MOST_LINKS;
	} );
};

/**
 * The words in the strongest pairs, and what links them.
 *
 * @param {Array}  pairs From getCompany.
 * @param {number} size  How many words to have.
 * @return {Object} { nodes, links }: Strong's numbers, and pairs.
 */
export function getNetwork( pairs, size ) {
	const nodes = new Set();
	for ( const { a, b } of pairs ) {
		const added = [ a, b ].filter( ( strongs ) => ! nodes.has( strongs ) );
		if ( nodes.size + added.length <= size ) {
			added.forEach( ( strongs ) => nodes.add( strongs ) );
		}
		if ( nodes.size === size ) {
			break;
		}
	}
	const all = [ ...nodes ];
	return { nodes: all, links: getStrongest( pairs, all ) };
}

/**
 * A word with its strongest companions, and what links them.
 *
 * @param {Array}  pairs   From getCompany.
 * @param {string} strongs The word.
 * @param {number} count   The most companions to have.
 * @return {Object} As getNetwork gives, with the word first.
 */
export function getAround( pairs, strongs, count ) {
	const companions = getCompanions( pairs, strongs, count ).map(
		( item ) => item.strongs
	);
	const nodes = [ strongs, ...companions ];
	// All of its own, and the strongest between the others.
	const between = new Set( getStrongest( pairs, companions ) );
	return {
		nodes,
		links: pairs.filter(
			( pair ) =>
				between.has( pair ) ||
				( pair.a === strongs && companions.includes( pair.b ) ) ||
				( pair.b === strongs && companions.includes( pair.a ) )
		),
	};
}
