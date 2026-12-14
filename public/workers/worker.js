var javascripture = {};
javascripture.api = {};

const otBooks = [
	'Genesis',
	'Exodus',
	'Leviticus',
	'Numbers',
	'Deuteronomy',
	'Joshua',
	'Judges',
	'Ruth',
	'I Samuel',
	'II Samuel',
	'I Kings',
	'II Kings',
	'I Chronicles',
	'II Chronicles',
	'Ezra',
	'Nehemiah',
	'Esther',
	'Job',
	'Psalms',
	'Proverbs',
	'Ecclesiastes',
	'Song of Solomon',
	'Isaiah',
	'Jeremiah',
	'Lamentations',
	'Ezekiel',
	'Daniel',
	'Hosea',
	'Joel',
	'Amos',
	'Obadiah',
	'Jonah',
	'Micah',
	'Nahum',
	'Habakkuk',
	'Zephaniah',
	'Haggai',
	'Zechariah',
	'Malachi',
];
const ntBooks = [
	'Matthew',
	'Mark',
	'Luke',
	'John',
	'Acts',
	'Romans',
	'I Corinthians',
	'II Corinthians',
	'Galatians',
	'Ephesians',
	'Philippians',
	'Colossians',
	'I Thessalonians',
	'II Thessalonians',
	'I Timothy',
	'II Timothy',
	'Titus',
	'Philemon',
	'Hebrews',
	'James',
	'I Peter',
	'II Peter',
	'I John',
	'II John',
	'III John',
	'Jude',
	'Revelation of John',
];
const allBooks = otBooks.concat( ntBooks );

self.postMessage( { task: 'loading', html: 'loading API' } );
importScripts( '../api/searchApi.js' );
self.postMessage( { task: 'loading', html: 'loading complete!' } );

// Copied from lib/reference.js.
function sortReferences(
	{ reference: referenceA },
	{ reference: referenceB }
) {
	const referenceAArray = referenceA.split( '.' );
	const referenceBArray = referenceB.split( '.' );
	const positionOfReferenceA = allBooks.indexOf( referenceAArray[ 0 ] );
	const positionOfReferenceB = allBooks.indexOf( referenceBArray[ 0 ] );

	if ( positionOfReferenceA === positionOfReferenceB ) {
		if ( referenceAArray[ 1 ] === referenceBArray[ 1 ] ) {
			return referenceAArray[ 2 ] - referenceBArray[ 2 ];
		}

		return referenceAArray[ 1 ] - referenceBArray[ 1 ];
	}

	return positionOfReferenceA - positionOfReferenceB;
}

// Copied from actions/index.js.
function getResultsForWord( parameters, versionData ) {
	const strongsNumber = parameters.lemma;
	const resultData = [];
	Object.keys( versionData ).forEach( ( book ) =>
		versionData[ book ].forEach( ( chapter, chapterNumber ) =>
			chapter.forEach( ( verse, verseNumber ) =>
				verse.forEach( ( word ) => {
					// Only split the word's numbers apart when it could match,
					// rather than making an array for every word in the Bible.
					if (
						! word[ 1 ] ||
						! word[ 1 ].includes( strongsNumber )
					) {
						return;
					}
					const lemmaArray = word[ 1 ].split( / |\// ); // should also split by &.
					if ( lemmaArray.indexOf( strongsNumber ) > -1 ) {
						resultData.push( {
							reference:
								book +
								'.' +
								( chapterNumber + 1 ) +
								'.' +
								( verseNumber + 1 ),
							word,
						} );
					}
				} )
			)
		)
	);
	return resultData.sort( sortReferences );
}

// Bible data, keyed by version. The worker loads each version once and keeps
// it, so the main thread doesn't have to copy a whole Bible for every search.
const versionData = {};
const versionLoading = {};

function getVersionData( dataKey, sentData ) {
	if ( sentData ) {
		if ( Object.keys( sentData ).length === 0 ) {
			// The page has no copy either: answer this request with no results,
			// but don't keep it, so the next search tries loading again.
			return Promise.resolve( sentData );
		}
		// The page sent its copy (edited, or one we couldn't load), so use that.
		versionData[ dataKey ] = sentData;
	}
	if ( versionData[ dataKey ] ) {
		return Promise.resolve( versionData[ dataKey ] );
	}
	if ( ! versionLoading[ dataKey ] ) {
		versionLoading[ dataKey ] = fetch( '../bibles/' + dataKey + '.json' )
			.then( function ( response ) {
				if ( ! response.ok ) {
					throw new Error( 'Response status: ' + response.status );
				}
				return response.json();
			} )
			.then( function ( json ) {
				// Don't overwrite an edited copy that arrived while loading.
				if ( ! versionData[ dataKey ] ) {
					versionData[ dataKey ] = json.books ? json.books : json;
				}
				return versionData[ dataKey ];
			} )
			.finally( function () {
				delete versionLoading[ dataKey ];
			} );
	}
	return versionLoading[ dataKey ];
}

// Handle messages one at a time, in order.
let queue = Promise.resolve();

self.addEventListener(
	'message',
	function ( e ) {
		const { task, parameters, dataKey, data } = e.data;
		if ( task !== 'search' && task !== 'word' ) {
			return;
		}

		queue = queue.then( function () {
			return getVersionData( dataKey, data ).then(
				function ( loadedData ) {
					let result = [];
					try {
						result =
							task === 'search'
								? javascripture.api.search.getReferences(
										parameters,
										loadedData
								  )
								: getResultsForWord( parameters, loadedData );
					} catch ( error ) {
						console.error( error );
					}
					self.postMessage( { task, parameters, result } );
				},
				function ( error ) {
					// Couldn't load it (e.g. offline with nothing cached), so ask
					// the page to send the copy it has.
					console.log( 'Worker could not load ' + dataKey, error );
					self.postMessage( {
						task: 'needData',
						request: { task, parameters, dataKey },
					} );
				}
			);
		} );
	},
	false
);
