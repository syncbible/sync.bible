import uniq from 'lodash/uniq.js';
import forEach from 'lodash/forEach.js';
import groupBy from 'lodash/groupBy.js';
import orderBy from 'lodash/orderBy.js';
import harmonised from '../data/harmonised.js';
import bible from '../data/bible.js';
import {
	createSearchItem,
	getItemLabel,
	isSearchItem,
	parseSearchItem,
} from './search-list.js';

// A Strong's number, e.g. H2265 or G26. Used in place of a book name to show
// every use of that word in a column.
const wordReferencePattern = /^[HG]\d+[a-z]?$/i;

// A column that lists words. Its word can be empty, when every word has been
// removed from it.
export const isWordReference = ( reference ) =>
	typeof reference?.word === 'string';

// A column's word is Strong's numbers and searches (see search-list.js)
// separated by spaces, or empty.
export const getWords = ( word ) => ( word ? word.split( ' ' ) : [] );

// What an icon that lists an item in the main panel does, given what the
// column it lists them in shows now.
export const getWordListMode = ( reference, item ) => {
	if ( ! isWordReference( reference ) ) {
		return 'replace';
	}

	// Removing a list's last word leaves its column empty.
	return getWords( reference.word ).includes( item ) ? 'remove' : 'add';
};

// Turns typed text such as " h2265  g26 " into "H2265 G26", or null if any
// part of it is not a Strong's number.
export const parseStrongsNumbers = ( text ) => {
	const words = String( text ).trim().split( /\s+/ );
	if ( ! words.every( ( word ) => wordReferencePattern.test( word ) ) ) {
		return null;
	}
	return words.map( ( word ) => word.toUpperCase() ).join( ' ' );
};

export const createReferenceLink = ( reference ) => {
	if ( isWordReference( reference ) ) {
		return (
			'/' +
			reference.version +
			'/' +
			getWords( reference.word )
				.map( ( word ) => word + '/' )
				.join( '' )
		);
	}

	let newReference =
		'/' +
		reference.version +
		'/' +
		reference.book +
		'/' +
		reference.chapter +
		'/' +
		reference.verse +
		'/';
	if ( reference.endVerse ) {
		newReference += reference.endVerse + '/';
	}
	return newReference;
};

export const createSyncedHashFromReference = (
	stateReference,
	newReference
) => {
	return stateReference
		.map( ( referenceToIgnore ) => {
			newReference.version = referenceToIgnore.version;
			return createReferenceLink( newReference );
		} )
		.join( '&' );
};

export const getHashFromStateReference = ( stateReference ) => {
	return stateReference
		.map( ( reference ) => {
			return createReferenceLink( reference );
		} )
		.join( '&' );
};

// The saved passage's address, for when the page's own address (its hash) has
// no verse. Null if there's nothing to restore.
export const getAddressToRestore = ( hash, savedReference ) => {
	const hasVerse = hash !== '' && hash !== '#' && hash !== '#/';
	if (
		hasVerse ||
		! savedReference.length ||
		! savedReference.every( Boolean )
	) {
		return null;
	}

	return getHashFromStateReference( savedReference );
};

export const getHashAndUpdateWithIndex = (
	stateReference,
	newReference,
	index
) => {
	const unmutatedReference = stateReference.map( ( reference, key ) => {
		if ( key === parseInt( index ) ) {
			newReference.version = reference.version;
			return newReference;
		}

		return reference;
	} );

	return getHashFromStateReference( unmutatedReference );
};

export const getVerseData = ( reference, version, data ) => {
	return data[ version ][ reference.book ][ reference.chapter - 1 ][
		reference.verse - 1
	];
};

export const mapVersionToData = ( book, version ) => {
	if ( version === 'LC' ) {
		return 'original';
	}

	return version;
};

export const getReferenceText = ( referenceObject ) => {
	if ( isWordReference( referenceObject ) ) {
		return getWords( referenceObject.word ).map( getItemLabel ).join( ' ' );
	}

	return (
		referenceObject &&
		referenceObject.book +
			' ' +
			referenceObject.chapter +
			':' +
			referenceObject.verse
	);
};

export const getReferenceFromString = ( referenceString ) => {
	const parts = referenceString.split( '.' );
	const book = parts[ 0 ];
	const chapter = parseInt( parts[ 1 ] );
	const verse = parseInt( parts[ 2 ] );
	return {
		book,
		chapter,
		verse,
	};
};

export const getAllLemmasFromReference = ( reference, data ) => {
	const verse =
		data[ reference.version ]?.[ reference.book ]?.[
			reference.chapter - 1
		]?.[ reference.verse - 1 ];
	if ( ! verse ) {
		return '';
	}
	const lemmas = verse.map( ( word ) => {
		const lemma = word[ 1 ]?.split( '/' ) || [];
		// filter out non-numeric lemmas
		return lemma.filter( ( singleLemma ) => ! isNaN( singleLemma[ 1 ] ) );
	} );

	// convert to string
	return lemmas.join( ' ' );
};

function getLemmasForBook( reference, data ) {
	return data.lemmas[ reference.book ]
		.map( ( chapter, chapterNumber ) => {
			return getLemmasForChapter(
				{ ...reference, chapter: chapterNumber + 1 },
				data
			);
		} )
		.flat();
}

function getLemmasForChapter( reference, data ) {
	return data.lemmas[ reference.book ][ reference.chapter - 1 ]
		.map( ( verse, verseNumber ) => {
			return getLemmasForVerse(
				{ ...reference, verse: verseNumber + 1 },
				data
			);
		} )
		.flat();
}

function getLemmasForVerse( reference, data ) {
	return data.lemmas[ reference.book ][ reference.chapter - 1 ][
		reference.verse - 1
	]
		.map( ( word ) => {
			return word.split( '/' );
		} )
		.flat();
}

export const getLemmasForReference = ( reference, data ) => {
	if (
		typeof data === 'undefined' ||
		typeof data.lemmas === 'undefined' ||
		typeof data.lemmas[ reference.book ] === 'undefined'
	) {
		return null;
	}

	// Get lemmas for book.
	if ( ! reference.chapter || reference.chapter === 'all' ) {
		return getLemmasForBook( reference, data );
	}

	// Get lemmas for chapter.
	if ( ! reference.verse || reference.verse === 'all' ) {
		return getLemmasForChapter( reference, data );
	}

	// Get lemmas for verse.
	return getLemmasForVerse( reference, data );
};

export const getReferenceFromSearchResult = ( result ) => {
	if ( ! result ) {
		return null;
	}
	const reference = result.split( '.' );
	return {
		book: reference[ 0 ],
		chapter: reference[ 1 ],
		verse: reference[ 2 ],
	};
};

export const compareTwoReferences = ( {
	referenceInfo: { reference, referenceToCompareWith, limit },
	data,
} ) => {
	if ( ! reference || ! referenceToCompareWith ) {
		return null;
	}

	const ref1Lemmas = getLemmasForReference( reference, data );
	const ref2Lemmas = getLemmasForReference( referenceToCompareWith, data );
	const comparison =
		ref1Lemmas &&
		ref1Lemmas.filter( ( lemma ) => {
			if (
				data.strongsObjectWithFamilies &&
				data.strongsObjectWithFamilies[ lemma ] &&
				data.strongsObjectWithFamilies[ lemma ].count < limit
			) {
				if ( ref2Lemmas.indexOf( lemma ) > -1 ) {
					return lemma;
				}
			}
		} );

	if ( comparison ) {
		return uniq( comparison );
	}
};

export const calculateRareWords = ( {
	referenceInfo: { reference, limit },
	data,
} ) => {
	if ( ! reference || ! data.strongsObjectWithFamilies ) {
		return null;
	}

	const lemmas = getLemmasForReference( reference, data );
	return uniq(
		lemmas.filter( ( lemma ) => {
			return (
				data.strongsObjectWithFamilies[ lemma ] &&
				data.strongsObjectWithFamilies[ lemma ].count < limit
			);
		} )
	);
};

export const calculateCommonWords = ( reference, data, limit = Infinity ) => {
	if ( ! reference ) {
		return null;
	}

	const lemmas = getLemmasForReference( reference, data );

	if ( lemmas ) {
		const counted = {};
		forEach( lemmas, ( lemma ) => {
			// Filter by total Bible count if limit is specified
			if (
				data.strongsObjectWithFamilies &&
				data.strongsObjectWithFamilies[ lemma ] &&
				data.strongsObjectWithFamilies[ lemma ].count < limit
			) {
				if ( typeof counted[ lemma ] === 'undefined' ) {
					counted[ lemma ] = 1;
				} else {
					counted[ lemma ] = counted[ lemma ] + 1;
				}
			}
		} );

		// Most used first.
		return Object.fromEntries(
			Object.entries( counted ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] )
		);
	}
};

export const calculateConnectionQuality = ( state ) => {
	const {
		referenceInfo: { reference },
		data,
	} = state;
	if ( ! reference ) {
		return null;
	}

	const comparisonState = JSON.parse( JSON.stringify( state ) );
	comparisonState.referenceInfo.limit = 99999999999;
	const numberOfWordsInReference = uniq(
		getLemmasForReference( reference, data )
	).length;
	const comparison = compareTwoReferences( comparisonState );
	const numberOfConnections = comparison ? comparison.length : 0;
	return numberOfConnections / numberOfWordsInReference;
};

// Versions that have been renamed, so old links and saved columns still open.
const renamedVersions = {
	byzparsed: 'Byz',
};

export const getVersionName = ( version ) =>
	renamedVersions[ version ] || version;

export const getReferenceFromHashFragment = function ( hash ) {
	const reference = hash.split( '/' );
	reference[ 1 ] = getVersionName( reference[ 1 ] );

	if ( ! reference[ 1 ] || reference[ 1 ] === '' ) {
		return null;
	}

	// A version with nothing after it is an empty word list.
	if ( ! reference[ 2 ] ) {
		return { version: reference[ 1 ], word: '' };
	}

	if (
		wordReferencePattern.test( reference[ 2 ] ) ||
		isSearchItem( reference[ 2 ] )
	) {
		const words = reference.slice( 2 ).map( ( part ) => {
			if ( isSearchItem( part ) ) {
				// Write it again, so the same search is always the same text.
				const terms = parseSearchItem( part );
				return terms && createSearchItem( terms );
			}
			return wordReferencePattern.test( part ) && part.toUpperCase();
		} );
		return {
			version: reference[ 1 ],
			// Drop repeats, e.g. from a hand-edited URL.
			word: [ ...new Set( words.filter( Boolean ) ) ].join( ' ' ),
		};
	}

	const version = reference[ 1 ],
		book = reference[ 2 ].replace( /%20/gi, ' ' ),
		chapter = parseInt( reference[ 3 ] ),
		verse = reference[ 4 ] ? parseInt( reference[ 4 ] ) : 1,
		endVerse = reference[ 5 ] ? parseInt( reference[ 5 ] ) : null;

	return { book, chapter, verse, endVerse, version };
};

export const getReferenceFromHash = function ( hash ) {
	if ( hash === '/' ) {
		return null;
	}
	const cleanHash = hash.replace( '#', '' ).split( '&' );
	return cleanHash.map( ( hashFragment ) => {
		return getReferenceFromHashFragment( hashFragment );
	} );
};

export const getRandomReference = function ( version = 'KJV' ) {
	var bookNumber = Math.floor( Math.random() * bible.Data.books.length ),
		chapterNumber = Math.floor(
			Math.random() * bible.Data.verses[ bookNumber ].length
		),
		numberOfVerses = bible.Data.verses[ bookNumber ][ chapterNumber ],
		verseNumber = Math.floor( Math.random() * numberOfVerses ),
		referenceObject = {};
	referenceObject.book = bible.Data.books[ bookNumber ][ 0 ];
	referenceObject.chapter = chapterNumber + 1;
	referenceObject.verse = verseNumber + 1;
	referenceObject.version = version;
	return referenceObject;
};

export const areReferencesInSync = ( stateReference ) => {
	let inSync = true;
	let previousReference = stateReference[ 0 ];
	stateReference.forEach( ( reference ) => {
		if ( previousReference.book !== reference.book ) {
			inSync = false;
		}
		if ( previousReference.chapter !== reference.chapter ) {
			inSync = false;
		}
		if ( previousReference.verse !== reference.verse ) {
			inSync = false;
		}
		previousReference = reference;
	} );
	return inSync;
};

export function getPreviousChapter( { book, chapter } ) {
	if ( book === 'Harmony' ) {
		if ( chapter === 1 ) {
			return null;
		}
		return { book, chapter: chapter - 1 };
	}

	let bookId = bible.getBookId( book + ' ' + chapter );
	if ( chapter == 1 && bookId > 1 ) {
		bookId--;
		chapter = bible.Data.verses[ bookId - 1 ].length;
	} else if ( chapter === 1 && bookId === 1 ) {
		return null;
	} else {
		chapter--;
	}

	const newBookName = bible.getBook( bookId );
	return { book: newBookName, chapter };
}
export function getNextChapter( { book, chapter } ) {
	if ( book === 'Harmony' ) {
		if ( chapter === harmonised.length ) {
			return null;
		}
		return { book, chapter: chapter + 1 };
	}
	let bookId = bible.getBookId( book + ' ' + chapter );
	if ( chapter < bible.Data.verses[ bookId - 1 ].length ) {
		chapter++;
	} else if ( bookId < bible.Data.books.length ) {
		bookId++;
		chapter = 1;
	} else {
		return null;
	}

	const newBookName = bible.getBook( bookId );
	return { book: newBookName, chapter };
}

export function getNumberOfVerses( { book, chapter } ) {
	if ( ! book || ! chapter ) {
		return 0;
	}
	if ( book === 'Harmony' ) {
		const harmonisedChapter = harmonised[ chapter - 1 ];
		return harmonisedChapter ? harmonisedChapter.length : 0;
	}
	const bookId = bible.getBookId( book + ' ' + chapter );
	const bookVerses = bible.Data.verses[ bookId - 1 ];
	return bookVerses ? bookVerses[ chapter - 1 ] : 0;
}

export function getHarmonisedReference( { chapter, verseNumber, index } ) {
	const books = [ 'Matthew', 'Mark', 'Luke', 'John' ];

	// Guard against invalid chapter or verse
	if (
		! harmonised[ chapter - 1 ] ||
		! harmonised[ chapter - 1 ][ verseNumber ]
	) {
		return {
			book: books[ index ],
			chapter: null,
			verseNumber: null,
			index,
		};
	}

	const harmonisedReference =
		harmonised[ chapter - 1 ][ verseNumber ][ index ];
	return {
		book: books[ index ],
		chapter: harmonisedReference[ 0 ] ?? null,
		verseNumber: harmonisedReference[ 1 ]
			? harmonisedReference[ 1 ] - 1
			: null,
		index,
	};
}

export function getHarmonisedVerses( { chapter, verseNumber } ) {
	// Guard against invalid chapter or verse
	if (
		! harmonised[ chapter - 1 ] ||
		! harmonised[ chapter - 1 ][ verseNumber ]
	) {
		return null;
	}
	return harmonised[ chapter - 1 ][ verseNumber ];
}

export const goToReferenceHelper = (
	stateReference,
	newReference,
	index,
	inSync = false
) => {
	if ( inSync ) {
		return createSyncedHashFromReference( stateReference, newReference );
	} else {
		return getHashAndUpdateWithIndex( stateReference, newReference, index );
	}
};

// Show every use of a word: in all columns when in sync, otherwise only in
// the target column. Each column keeps its own version. `mode` says what to do
// with a column that already lists words: 'replace' them, 'add' this word to
// them, or 'remove' this word from them.
export const goToWordHelper = (
	stateReference,
	word,
	index,
	inSync = false,
	mode = 'replace'
) => {
	const newReference = stateReference.map( ( reference, key ) => {
		if ( ! inSync && key !== parseInt( index ) ) {
			return reference;
		}

		if ( mode === 'replace' || ! isWordReference( reference ) ) {
			return { version: reference.version, word };
		}

		const currentWords = getWords( reference.word );
		const newWords =
			mode === 'add'
				? [ ...new Set( [ ...currentWords, ...getWords( word ) ] ) ]
				: currentWords.filter(
						( currentWord ) =>
							! getWords( word ).includes( currentWord )
				  );

		return { version: reference.version, word: newWords.join( ' ' ) };
	} );

	return getHashFromStateReference( newReference );
};

export const addColumnHelper = ( stateReference, version = '' ) => {
	if ( stateReference.length < 1 ) {
		return createReferenceLink( getRandomReference( version ) );
	}

	const referenceToAdd = stateReference[ stateReference.length - 1 ];
	if ( version ) {
		referenceToAdd.version = version;
	}
	const newReference = [ ...stateReference, referenceToAdd ];
	return getHashFromStateReference( newReference );
};

export const deleteColumnHelper = ( stateReference ) => {
	stateReference.splice( stateReference.length - 1, 1 );
	return getHashFromStateReference( stateReference );
};

export const deleteColumnByIndexHelper = ( stateReference, index ) => {
	const newReference = stateReference.filter( ( ref, i ) => i !== index );
	return getHashFromStateReference( newReference );
};

export const getSyncReference = ( stateReference ) => {
	const syncedReference = stateReference.map( ( reference ) => {
		if ( isWordReference( stateReference[ 0 ] ) ) {
			return {
				version: reference.version,
				word: stateReference[ 0 ].word,
			};
		}

		let newSyncedReference = {
			book: stateReference[ 0 ].book,
			chapter: stateReference[ 0 ].chapter,
			verse: stateReference[ 0 ].verse,
			version: reference.version,
		};

		if ( stateReference[ 0 ].book === 'Harmony' ) {
			const harmonisedReference = getReferenceFromHarmony(
				stateReference[ 0 ]
			);
			newSyncedReference = {
				...newSyncedReference,
				...harmonisedReference,
				verse: harmonisedReference.verse - 1,
				version: reference.version,
			};
		}

		if ( stateReference[ 0 ].endVerse ) {
			newSyncedReference.endVerse = stateReference[ 0 ].endVerse;
		}
		return newSyncedReference;
	} );

	return getHashFromStateReference( syncedReference );
};

function getReferenceFromHarmony( { chapter, verse, version } ) {
	const books = [ 'Matthew', 'Mark', 'Luke', 'John' ];
	const harmonisedVerses = getHarmonisedVerses( {
		chapter: chapter,
		verseNumber: verse,
	} );
	const harmonisedReference = harmonisedVerses
		.filter(
			( singleharmonisedReference ) =>
				singleharmonisedReference.length > 0
		)
		.map( ( singleharmonisedReference, index ) => {
			return {
				book: books[ index ],
				chapter: singleharmonisedReference[ 0 ],
				verse: singleharmonisedReference[ 1 ],
			};
		} );

	return {
		...harmonisedReference[ 0 ],
		version,
	};
}

export const getUnSyncReference = ( stateReference ) => {
	const unSyncedReference = stateReference.map( ( reference, index ) => {
		if ( index === 0 && reference.book === 'Harmony' ) {
			return getReferenceFromHarmony( reference );
		}
		if ( index > 0 ) {
			return getRandomReference( reference.version );
		}

		return reference;
	} );
	return getHashFromStateReference( unSyncedReference );
};

export const getNewVersionHash = ( stateReference, index, version ) => {
	const newReference = stateReference.map( ( reference, referenceIndex ) => {
		if ( referenceIndex === index ) {
			return { ...reference, version };
		}

		return reference;
	} );

	return getHashFromStateReference( newReference );
};

export const swapColumnsHash = ( stateReference, indexA, indexB ) => {
	const newReference = stateReference.map( ( ref, index ) => {
		if ( index === indexA ) {
			return { ...stateReference[ indexB ] };
		}
		if ( index === indexB ) {
			return { ...stateReference[ indexA ] };
		}
		return { ...ref };
	} );

	return getHashFromStateReference( newReference );
};

export const sortReferences = (
	{ reference: referenceA },
	{ reference: referenceB }
) => {
	const referenceAArray = referenceA.split( '.' );
	const referenceBArray = referenceB.split( '.' );
	const positionOfReferenceA = bible.Data.allBooks.indexOf(
		referenceAArray[ 0 ]
	);
	const positionOfReferenceB = bible.Data.allBooks.indexOf(
		referenceBArray[ 0 ]
	);

	if ( positionOfReferenceA === positionOfReferenceB ) {
		if ( referenceAArray[ 1 ] === referenceBArray[ 1 ] ) {
			return referenceAArray[ 2 ] - referenceBArray[ 2 ];
		}

		return referenceAArray[ 1 ] - referenceBArray[ 1 ];
	}

	return positionOfReferenceA - positionOfReferenceB;
};

export const sortCountedReferences = ( reference1, reference2 ) => {
	const difference = reference2.value - reference1.value;
	if ( difference === 0 ) {
		return sortReferences( reference1, reference2 );
	}

	return difference;
};

function sortByReference( reference ) {
	const bookId = bible.Data.allBooks.indexOf( reference[ 0 ][ 0 ] ) + 1;
	const chapter = parseInt( reference[ 0 ][ 1 ] );
	const verse = parseInt( reference[ 0 ][ 2 ] );
	return bookId * 10000 + chapter * 100 + verse;
}

/* This can be removed I think
Leaving it in incase there's any useful code here.
export const getCombinedResults = ( list, group ) => {
	let combined = [];
	list.forEach( ( item ) => {
		let results = item.results;
		if ( item.results && item.results.length > 0 ) {
			results = item.results.map( ( { reference } ) => {
				if ( group === 'book' ) {
					return reference.split( '.' )[ 0 ];
				}
				if ( group === 'chapter' ) {
					return reference.split( '.' )[ 0 ] + '.' + reference.split( '.' )[ 1 ];
				}
				return reference;
			 } );
		}
		const uniqueResults = [ ...new Set( results ) ];
		combined = combined.concat( uniqueResults );
	} );

	const countedResults = countBy( combined );
	const countedResultsArray = Object.keys( countedResults ).map(reference => ({ reference, value: countedResults[reference] }));
	const sortedResults = countedResultsArray.sort( sortCountedReferences ).filter( result => result.value > 1 );
	return sortedResults;
};*/

export function getCombinedResults( listResults, group ) {
	// Use a Set to track uniqueness across all results as we go
	const seenInCurrentList = new Set();
	const combinedResults = [];

	for ( const results of listResults ) {
		if ( ! results ) continue;

		seenInCurrentList.clear();

		for ( const { reference } of results ) {
			let key;
			if ( group === 'book' ) {
				// Extract book without splitting the entire string
				const dotIndex = reference.indexOf( '.' );
				key =
					dotIndex > -1
						? reference.substring( 0, dotIndex )
						: reference;
			} else if ( group === 'chapter' ) {
				// Extract book.chapter without splitting the entire string
				const firstDot = reference.indexOf( '.' );
				if ( firstDot > -1 ) {
					const secondDot = reference.indexOf( '.', firstDot + 1 );
					key =
						secondDot > -1
							? reference.substring( 0, secondDot )
							: reference;
				} else {
					key = reference;
				}
			} else {
				key = reference;
			}

			// Only add if we haven't seen it in the current list
			if ( ! seenInCurrentList.has( key ) ) {
				seenInCurrentList.add( key );
				combinedResults.push( key );
			}
		}
	}

	return combinedResults;
}

export const getGroupedResults = (
	results,
	selectedGroup,
	sort,
	interfaceLanguage
) => {
	let resultsToDisplay;
	// Allow results to be an array of strings or an array of objects with a reference property.
	const resultsArray = results.map( ( result ) => {
		if ( ! result ) {
			return;
		}
		let reference = '';
		if ( typeof result.reference === 'string' ) {
			reference = result.reference;
		}
		if ( typeof result === 'string' ) {
			reference = result;
		}
		if ( typeof reference === 'string' ) {
			return reference.split( '.' );
		}
		return reference;
	} );

	if ( selectedGroup === 'book' ) {
		resultsToDisplay = groupBy( resultsArray, function ( item ) {
			if ( Array.isArray( item ) ) {
				return bible.getTranslatedBookName(
					item[ 0 ],
					interfaceLanguage
				);
			}
		} );
	} else if ( selectedGroup === 'chapter' ) {
		resultsToDisplay = groupBy( resultsArray, function ( item ) {
			if ( Array.isArray( item ) ) {
				return (
					bible.getTranslatedBookName(
						item[ 0 ],
						interfaceLanguage
					) +
					' ' +
					item[ 1 ]
				);
			}
		} );
	} else if ( selectedGroup === 'verse' ) {
		resultsToDisplay = groupBy( resultsArray, function ( item ) {
			if ( Array.isArray( item ) ) {
				return (
					bible.getTranslatedBookName(
						item[ 0 ],
						interfaceLanguage
					) +
					' ' +
					item[ 1 ] +
					':' +
					item[ 2 ]
				);
			}
		} );
	} else if ( selectedGroup === 'word' ) {
		resultsToDisplay = groupBy( results, function ( { word } ) {
			return word && word[ 0 ] && word[ 0 ].toLowerCase();
		} );
	} else if ( selectedGroup === 'morph' ) {
		resultsToDisplay = groupBy( results, function ( { word } ) {
			return word && word[ 2 ];
		} );
	} else if ( selectedGroup === 'strongs' ) {
		// Group by Strong's number from matchDetails
		resultsToDisplay = {};
		results.forEach( ( result ) => {
			if ( result.matchDetails ) {
				const details = Array.isArray( result.matchDetails )
					? result.matchDetails
					: [ result.matchDetails ];
				details.forEach( ( detail ) => {
					if ( detail.strongsNumber ) {
						if ( ! resultsToDisplay[ detail.strongsNumber ] ) {
							resultsToDisplay[ detail.strongsNumber ] = [];
						}
						// Add the full result with strongsNumber property for compatibility
						resultsToDisplay[ detail.strongsNumber ].push( {
							...result,
							strongsNumber: detail.strongsNumber,
						} );
					}
				} );
			}
		} );
	}

	if ( sort !== 'reference' ) {
		return orderBy( resultsToDisplay, [ 'length' ], [ sort ] );
	} else {
		return orderBy( resultsToDisplay, [ sortByReference ] );
	}
};

export function findHarmonisedReference( { book, chapter, verse, version } ) {
	const books = [ 'Matthew', 'Mark', 'Luke', 'John' ];
	const bookIndex = books.indexOf( book );
	if ( bookIndex === -1 ) {
		return { book, chapter, verse, version };
	}

	let harmonisedVerse;
	const harmonisedChapter = harmonised.findIndex( ( harmonisedChapter ) => {
		harmonisedVerse = harmonisedChapter.findIndex( ( harmonisedArray ) => {
			return (
				harmonisedArray[ bookIndex ][ 0 ] === parseInt( chapter ) &&
				harmonisedArray[ bookIndex ][ 1 ] === parseInt( verse )
			);
		} );

		return harmonisedVerse > -1;
	} );

	return {
		book: 'Harmony',
		chapter: harmonisedChapter + 1,
		verse: harmonisedVerse + 1,
		version,
	};
}

export function getHashFromAction( action ) {
	return action?.payload?.location?.pathname;
}
