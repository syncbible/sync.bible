// How strongly other passages are linked to an open verse by the Hebrew and
// Greek words they share, counting words in the verses around them too.
//
// Each word they share adds its rarity, times how near it is to the verse on
// each side. A word from the same family adds half as much, and each word
// counts once, where it counts most.

// How much a word from the same family counts, against the word itself.
const FAMILY_SHARE = 0.5;

/**
 * How much a shared word counts for: much more for rare words, and nothing for
 * a word in every verse.
 *
 * @param {number} count      How many verses it's in.
 * @param {number} verseCount How many verses there are.
 * @return {number} The rarity.
 */
export const getRarity = ( count, verseCount ) =>
	count > 0 ? Math.log( verseCount / count ) : 0;

/**
 * How much a word counts for by how far it is from the verse: all of it in the
 * verse itself, half a verse away, a third two away.
 *
 * @param {number} distance In verses.
 * @return {number} From 0 to 1.
 */
export const getNearness = ( distance ) => 1 / ( 1 + distance );

// The verses around one, within its book. None for a verse that isn't in the
// list of verses, such as Revelation 22:21.
const getContext = ( position, context, bible ) => {
	const book = bible.getBook( position );
	if ( ! book ) {
		return [];
	}
	const { start, end } = book;
	const verses = [];
	for (
		let other = Math.max( start, position - context );
		other < Math.min( end, position + context + 1 );
		other++
	) {
		verses.push( other );
	}
	return verses;
};

// Verses whose context overlaps the open verse's, which share its words only
// because they share its verses.
const isTooNear = ( source, target, context, bible ) =>
	bible.getBook( source ).start === bible.getBook( target ).start &&
	Math.abs( target - source ) <= 2 * context;

/**
 * The words in an open verse's context, and the words they match elsewhere:
 * themselves, and others in their family, for half. Each word that matches is
 * kept once, with the most it can count for.
 *
 * @param {number} source  Where the open verse is.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   As in scoreVerses.
 * @param {number} uses    How many verses a word can be in to count.
 * @return {Map} By the word matched: { sourceStrongs, from, share, most,
 *               isFamily }, where from is where the open verse's word is,
 *               share is how much it counts for before its rarity and
 *               nearness in the other passage, and most is the most its
 *               rarity can be.
 */
const getMatches = ( source, context, bible, uses ) => {
	const isRare = ( strongs ) => bible.versesWith( strongs ).length <= uses;
	const matches = new Map();
	const add = ( strongs, match ) => {
		if ( ( matches.get( strongs )?.share ?? 0 ) < match.share ) {
			matches.set( strongs, match );
		}
	};
	getContext( source, context, bible ).forEach( ( position ) => {
		const nearness = getNearness( Math.abs( position - source ) );
		bible
			.wordsAt( position )
			.filter( isRare )
			.forEach( ( strongs ) => {
				add( strongs, {
					sourceStrongs: strongs,
					from: position,
					share: nearness,
					most: Infinity,
					isFamily: false,
				} );
				// A family's words count for no more than the open verse's word
				// does, so a common word doesn't make a rare one in its family,
				// such as a name, look like a rare link.
				const most = getRarity(
					bible.versesWith( strongs ).length,
					bible.getVerseCount( strongs )
				);
				bible
					.getFamily( strongs )
					.filter( isRare )
					.forEach( ( other ) =>
						add( other, {
							sourceStrongs: strongs,
							from: position,
							share: nearness * FAMILY_SHARE,
							most,
							isFamily: true,
						} )
					);
			} );
	} );
	return matches;
};

/**
 * How strongly each verse, with its context, is linked to an open verse.
 *
 * @param {number}   source           Where the open verse is.
 * @param {number}   context          How many verses either side count.
 * @param {Object}   bible            The Bible's words.
 * @param {number}   bible.verseCount How many verses there are.
 * @param {Function} bible.wordsAt    A verse's Strong's numbers, each once.
 * @param {Function} bible.versesWith Where a Strong's number is, in order.
 * @param {Function} bible.getBook    The book a verse is in: { start, end }.
 * @param {Function} bible.getFamily  The other words in a word's family.
 * @param {Function} bible.getVerseCount How many verses are in a word's
 *                                       language, to say how rare it is.
 * @param {number=}  uses             How many verses a word can be in to count.
 * @return {Float64Array} The score of each verse, by where it is.
 */
export function scoreVerses( source, context, bible, uses = Infinity ) {
	const scores = new Float64Array( bible.verseCount );
	// The most a word counts for in each verse, for one word at a time.
	const best = new Float64Array( bible.verseCount );
	getMatches( source, context, bible, uses ).forEach(
		( { share, most }, strongs ) => {
			const verses = bible.versesWith( strongs );
			const weight =
				Math.min(
					getRarity( verses.length, bible.getVerseCount( strongs ) ),
					most
				) * share;
			if ( ! weight ) {
				return;
			}
			const touched = [];
			verses.forEach( ( position ) =>
				getContext( position, context, bible ).forEach( ( target ) => {
					if ( isTooNear( source, target, context, bible ) ) {
						return;
					}
					const counts =
						weight * getNearness( Math.abs( position - target ) );
					if ( counts > best[ target ] ) {
						if ( ! best[ target ] ) {
							touched.push( target );
						}
						best[ target ] = counts;
					}
				} )
			);
			touched.forEach( ( target ) => {
				scores[ target ] += best[ target ];
				best[ target ] = 0;
			} );
		}
	);
	return scores;
}

/**
 * The passages linked to an open verse: the verse that scores most, with its
 * context, then the next that doesn't share any of its context, and so on.
 *
 * @param {Float64Array} scores  As scoreVerses gives them.
 * @param {number}       context How many verses either side count.
 * @param {Object}       bible   As in scoreVerses.
 * @return {Array} { start, end, position, strength } for each, strongest first,
 *                 where end is after its last verse, and position is the verse
 *                 it's around.
 */
export function getPassages( scores, context, bible ) {
	const candidates = [];
	scores.forEach( ( score, position ) => {
		if ( score > 0 ) {
			candidates.push( position );
		}
	} );
	candidates.sort( ( a, b ) => scores[ b ] - scores[ a ] || a - b );
	// Verses whose context would overlap a passage's.
	const isTaken = new Uint8Array( scores.length );
	const passages = [];
	candidates.forEach( ( position ) => {
		if ( isTaken[ position ] ) {
			return;
		}
		const { start, end } = bible.getBook( position );
		for (
			let other = Math.max( start, position - 2 * context );
			other < Math.min( end, position + 2 * context + 1 );
			other++
		) {
			isTaken[ other ] = 1;
		}
		passages.push( {
			start: Math.max( start, position - context ),
			end: Math.min( end, position + context + 1 ),
			position,
			strength: scores[ position ],
		} );
	} );
	return passages;
}

/**
 * What links an open verse to another: the words they share, and where they
 * are on each side.
 *
 * @param {number} source  Where the open verse is.
 * @param {number} target  Where the other verse is.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   As in scoreVerses.
 * @param {number=} uses   How many verses a word can be in to count.
 * @return {Array} { strongs, sourceStrongs, from, to, weight, isFamily } for
 *                 each, most first, where strongs is the word in the other
 *                 passage and sourceStrongs the one it matches in the open
 *                 verse's.
 */
export function getConnections(
	source,
	target,
	context,
	bible,
	uses = Infinity
) {
	if ( isTooNear( source, target, context, bible ) ) {
		return [];
	}
	const matches = getMatches( source, context, bible, uses );
	const found = new Map();
	getContext( target, context, bible ).forEach( ( position ) =>
		bible.wordsAt( position ).forEach( ( strongs ) => {
			const match = matches.get( strongs );
			if ( ! match ) {
				return;
			}
			const weight =
				Math.min(
					getRarity(
						bible.versesWith( strongs ).length,
						bible.getVerseCount( strongs )
					),
					match.most
				) *
				match.share *
				getNearness( Math.abs( position - target ) );
			if ( weight > ( found.get( strongs )?.weight ?? 0 ) ) {
				found.set( strongs, {
					strongs,
					sourceStrongs: match.sourceStrongs,
					from: match.from,
					to: position,
					weight,
					isFamily: match.isFamily,
				} );
			}
		} )
	);
	return [ ...found.values() ].sort( ( a, b ) => b.weight - a.weight );
}

/**
 * The Bible's words, as scoreVerses takes them.
 *
 * @param {Map}     index      Each Strong's number to the verses it's in, in
 *                             order, as indexWordVerses gives it.
 * @param {number}  verseCount How many verses there are.
 * @param {Array}   books      Each book's verses: { start, end, isNew }, in
 *                             order, where isNew is whether it's in the New
 *                             Testament.
 * @param {?Object} families   strongsObjectWithFamilies, if it's loaded.
 * @return {Object} { verseCount, wordsAt, versesWith, getBook, getFamily,
 *                  getVerseCount }.
 */
export function getBibleWords( index, verseCount, books, families ) {
	const words = Array.from( { length: verseCount }, () => [] );
	const verses = new Map();
	index.forEach( ( found, strongs ) => {
		verses.set(
			strongs,
			found.map( ( { position } ) => position )
		);
		found.forEach( ( { position } ) => words[ position ].push( strongs ) );
	} );
	const bookAt = new Array( verseCount );
	// Greek words are in the New Testament, and Hebrew in the Old.
	const newCount = books
		.filter( ( { isNew } ) => isNew )
		.reduce( ( sum, { start, end } ) => sum + end - start, 0 );
	books.forEach( ( book ) => bookAt.fill( book, book.start, book.end ) );
	const members = new Map();
	Object.entries( families || {} ).forEach( ( [ strongs, { family } ] ) => {
		if ( ! family ) {
			return;
		}
		if ( ! members.has( family ) ) {
			members.set( family, [] );
		}
		members.get( family ).push( strongs );
	} );
	return {
		verseCount,
		wordsAt: ( position ) => words[ position ],
		versesWith: ( strongs ) => verses.get( strongs ) || [],
		getBook: ( position ) => bookAt[ position ],
		getFamily: ( strongs ) =>
			( members.get( families?.[ strongs ]?.family ) || [] ).filter(
				( other ) => other !== strongs
			),
		getVerseCount: ( strongs ) =>
			strongs.startsWith( 'G' ) ? newCount : verseCount - newCount,
	};
}

/**
 * @param {string} name  The first verse's name, such as Psalm 3:4.
 * @param {Object} first The first verse: { book, chapter, verse }.
 * @param {Object} last  The last verse, in the same book.
 * @return {string} Such as Psalm 3:4–8, or Psalm 3:7–4:2.
 */
export function getRangeName( name, first, last ) {
	if ( first.chapter !== last.chapter ) {
		return `${ name }–${ last.chapter }:${ last.verse }`;
	}
	return first.verse === last.verse ? name : `${ name }–${ last.verse }`;
}

/**
 * Each open verse's passages: those that share a word that's rare enough, with
 * what links them, words from the same family included.
 *
 * @param {number[]} sources Where the open verses are.
 * @param {number}   context How many verses either side count.
 * @param {number}   uses    How many verses a word can be in to link them.
 * @param {Object}   bible   As in scoreVerses.
 * @return {Array} { source, passages } for each open verse, where each passage
 *                 is as getPassages gives it, with an id, its share of the
 *                 strongest, and its connections, as getConnections gives
 *                 them.
 */
export const getPassageLinks = ( sources, context, uses, bible ) =>
	sources.map( ( source ) => {
		// A word from the same family adds to a link, but doesn't make one.
		const own = scoreVerses(
			source,
			context,
			{ ...bible, getFamily: () => [] },
			uses
		);
		const scores = scoreVerses( source, context, bible, uses ).map(
			( score, position ) => ( own[ position ] ? score : 0 )
		);
		const strongest = scores.reduce(
			( most, score ) => Math.max( most, score ),
			0
		);
		const passages = getPassages( scores, context, bible ).map(
			( passage ) => ( {
				...passage,
				id: `${ source }-${ passage.position }`,
				share: passage.strength / strongest,
				connections: getConnections(
					source,
					passage.position,
					context,
					bible,
					uses
				),
			} )
		);
		return { source, passages };
	} );

/**
 * @param {number[]} positions Where some verses are.
 * @param {number}   context   How many verses either side count.
 * @param {Object}   bible     As in scoreVerses: only getBook is needed.
 * @return {number[]} Those verses and the ones in their context, each once, in
 *                    order.
 */
export function widen( positions, context, bible ) {
	const found = new Set();
	positions.forEach( ( position ) =>
		getContext( position, context, bible ).forEach( ( other ) =>
			found.add( other )
		)
	);
	return [ ...found ].sort( ( a, b ) => a - b );
}

/**
 * @param {number[]} positions Where some verses are, in order.
 * @param {Object}   bible     As in scoreVerses: only getBook is needed.
 * @return {Array} { start, end } for each run of neighbouring verses in a
 *                 book, where end is after its last verse.
 */
export function getPassageRuns( positions, bible ) {
	const runs = [];
	positions.forEach( ( position ) => {
		const last = runs[ runs.length - 1 ];
		if (
			last?.end === position &&
			bible.getBook( position ).start ===
				bible.getBook( last.start ).start
		) {
			last.end = position + 1;
		} else {
			runs.push( { start: position, end: position + 1 } );
		}
	} );
	return runs;
}

/**
 * Where the open words meet: the verses they're used in that another of them
 * is used within the context of.
 *
 * @param {Array}  lines   From the open words to their verses, as
 *                         getWordLines gives them: { strongs, position }.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   As in scoreVerses: only getBook is needed.
 * @return {number[]} Where they meet, in order.
 */
export function getNearMeetings( lines, context, bible ) {
	const wordsAt = new Map();
	lines.forEach( ( { strongs, position } ) => {
		if ( ! wordsAt.has( position ) ) {
			wordsAt.set( position, new Set() );
		}
		wordsAt.get( position ).add( strongs );
	} );
	// Two or more different words in its context, its own among them.
	return [ ...wordsAt.keys() ]
		.filter( ( position ) => {
			const near = new Set();
			getContext( position, context, bible ).forEach( ( other ) =>
				wordsAt
					.get( other )
					?.forEach( ( strongs ) => near.add( strongs ) )
			);
			return near.size > 1;
		} )
		.sort( ( a, b ) => a - b );
}

/**
 * Each open word's lines to the verses it's in, one to each passage: verses
 * whose contexts touch, within a book, are one passage. With no context, each
 * verse is its own.
 *
 * @param {Array}  lines   From the open words to their verses, as
 *                         getWordLines gives them.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   As in scoreVerses: only getBook is needed.
 * @return {Array} { id, strongs, start, end, position, count } for each, word
 *                 by word in the order they come, where the passage is from
 *                 start to before end, position is its middle verse, and count
 *                 is how many of its verses the word is in.
 */
export function groupWordLines( lines, context, bible ) {
	const byWord = new Map();
	lines.forEach( ( { strongs, position } ) => {
		if ( ! byWord.has( strongs ) ) {
			byWord.set( strongs, [] );
		}
		byWord.get( strongs ).push( position );
	} );
	return [ ...byWord ].flatMap( ( [ strongs, positions ] ) => {
		const sorted = [ ...new Set( positions ) ].sort( ( a, b ) => a - b );
		const runs = context
			? getPassageRuns( widen( sorted, context, bible ), bible )
			: sorted.map( ( position ) => ( {
					start: position,
					end: position + 1,
			  } ) );
		return runs.map( ( { start, end } ) => ( {
			id: `${ strongs }-${ start }`,
			strongs,
			start,
			end,
			position: Math.floor( ( start + end - 1 ) / 2 ),
			count: sorted.filter(
				( position ) => position >= start && position < end
			).length,
		} ) );
	} );
}

/**
 * The open words' verses as passages, as groupWordLines finds them but for all
 * the words together, for the list of what's linked.
 *
 * @param {Array}  verses  { position, words } for each, in order, as
 *                         getWordLines gives them.
 * @param {number} context How many verses either side count.
 * @param {Object} bible   As in scoreVerses: only getBook is needed.
 * @return {Array} { start, end, position, words } for each passage, in order,
 *                 where it's from start to before end, position is its middle
 *                 verse, and words are those in any of its verses.
 */
export function groupWordVerses( verses, context, bible ) {
	const positions = verses.map( ( { position } ) => position );
	const runs = context
		? getPassageRuns( widen( positions, context, bible ), bible )
		: positions.map( ( position ) => ( {
				start: position,
				end: position + 1,
		  } ) );
	return runs.map( ( { start, end } ) => ( {
		start,
		end,
		position: Math.floor( ( start + end - 1 ) / 2 ),
		words: [
			...new Set(
				verses
					.filter(
						( { position } ) => position >= start && position < end
					)
					.flatMap( ( { words } ) => words )
			),
		],
	} ) );
}
