// Internal
import bible from '../../data/bible.js';
import {
	getBookIndex,
	OPENBIBLE_CODES,
	titleCaseCode,
	USFM_CODES,
	isOldTestament,
} from './books';
import { getVersionLanguage, toSpeechLanguage } from './languages';

/**
 * Audio sources.
 *
 * Each source describes one recording (or the device voice) for a version:
 * {
 *   id: string,            unique id, used to remember the chosen source
 *   label: string,         shown in the player, in English; it's the key for the interface
 *                          translations in src/locales, with {placeholders} filled from labelVars
 *   labelVars: object,     optional values for the label's placeholders
 *   type: 'file' | 'speech',
 *   note: string,          optional caveat shown in the player (also a translation key)
 *   getChapter: async ( { book, chapter } ) => ( { url, timestamps } ) // type 'file' only
 *   lang: string,          BCP 47 language for the speech synthesiser // type 'speech' only
 * }
 *
 * `timestamps` is an optional map of verse number to start time in seconds,
 * which lets the player start from, and highlight, a particular verse.
 */

/**
 * openbible.com - public domain chapter recordings of the Berean Standard Bible
 * and the King James Version. No API key is required and the files are served
 * directly, so these work anywhere an <audio> element does.
 * https://openbible.com/audio/
 */
const OPENBIBLE_BASE_URL = 'https://openbible.com/audio/';
const OPENBIBLE_RECORDINGS = {
	BSB: [
		{ folder: 'souer', suffix: '', narrator: 'Bob Souer' },
		{ folder: 'hays', suffix: '_H', narrator: 'Barry Hays' },
		{ folder: 'gilbert', suffix: '_G', narrator: 'Jordan Gilbert' },
		{ folder: 'david', suffix: '_D', narrator: 'David' },
		{ folder: 'arabella', suffix: '_A', narrator: 'Arabella' },
		{ folder: 'sophia', suffix: '_S', narrator: 'Sophia' },
		{
			folder: 'bsb_frederick_surrey',
			suffix: '_FS',
			narrator: 'Frederick Surrey',
		},
	],
	KJV: [
		{ folder: 'kjv', suffix: '', narrator: null },
		{ folder: 'kjv_sophia', suffix: '_S', narrator: 'Sophia' },
	],
};

// Verse timings generated for some of these recordings by
// scripts/verse-timings/align.py. index.json lists the books timed for each
// recording folder, e.g. { souer: [ 'Gen', ... ] }.
const OPENBIBLE_TIMINGS_PATH = 'audio-timings/openbible';
let openBibleIndexPromise;

function getOpenBibleIndex() {
	if ( ! openBibleIndexPromise ) {
		openBibleIndexPromise = fetchJson(
			`${ OPENBIBLE_TIMINGS_PATH }/index.json`
		).catch( ( error ) => {
			openBibleIndexPromise = null;
			throw error;
		} );
	}
	return openBibleIndexPromise;
}

async function getOpenBibleTimestamps( folder, bookCode, chapter ) {
	try {
		const index = await getOpenBibleIndex();
		if ( ! index[ folder ]?.includes( bookCode ) ) {
			return null;
		}
		const timings = await getTimings(
			`${ OPENBIBLE_TIMINGS_PATH }/${ folder }/${ bookCode }.json`
		);
		return toTimestamps( timings[ chapter - 1 ] );
	} catch ( error ) {
		// Without timings the chapter still plays, just not from a verse.
		console.warn( error );
		return null;
	}
}

function getOpenBibleSources( version ) {
	const recordings = OPENBIBLE_RECORDINGS[ version ] || [];
	return recordings.map( ( { folder, suffix, narrator } ) => ( {
		id: `openbible:${ folder }`,
		label: narrator
			? '{version} read by {narrator}'
			: '{version} (openbible.com)',
		labelVars: { version, narrator },
		type: 'file',
		getChapter: async ( { book, chapter } ) => {
			const bookIndex = getBookIndex( book );
			const bookNumber = String( bookIndex + 1 ).padStart( 2, '0' );
			const chapterNumber = String( chapter ).padStart( 3, '0' );
			const bookCode = OPENBIBLE_CODES[ bookIndex ];
			return {
				url: `${ OPENBIBLE_BASE_URL }${ folder }/${ version }_${ bookNumber }_${ bookCode }_${ chapterNumber }${ suffix }.mp3`,
				timestamps: await getOpenBibleTimestamps(
					folder,
					bookCode,
					chapter
				),
			};
		},
	} ) );
}

/**
 * Global Bible Tools - Hebrew and Greek recordings with verse timings, as used
 * by their study app (https://github.com/globalbibletools/study-app).
 * The MP3s are copied to our S3 bucket by scripts/mirror-gbt-audio.sh and
 * served through CloudFront. The verse timings are copied into
 * public/audio-timings/gbt by scripts/fetch-gbt-audio-timings.js.
 */
// Our CloudFront distribution. It sends CORS headers, so these files can be
// saved for offline listening (see offline.js and public/sw.js).
export const GBT_ORIGIN = 'https://d27klxkmkurpui.cloudfront.net';
const GBT_BASE_URL = `${ GBT_ORIGIN }/audio/v1`;
const GBT_TIMINGS_PATH = 'audio-timings/gbt';
const GBT_RECORDINGS = [
	{
		id: 'HEB',
		testament: 'OT',
		language: 'hbo',
		label: 'Hebrew read by {narrator}',
		narrator: 'Abraham Shmueloff',
	},
	{
		id: 'RDB',
		testament: 'OT',
		language: 'hbo',
		label: 'Hebrew read by {narrator}',
		narrator: 'Rabbi Dan Beeri',
	},
	{
		id: 'TK',
		testament: 'NT',
		language: 'grc',
		label: 'Textus Receptus read by {narrator} (modern pronunciation)',
		narrator: 'Theo Karvounakis',
		// The versions that are this text, others get a note that the wording may differ.
		versions: [ 'TR', 'Elzevir', 'grctreb' ],
		note: 'This recording reads the Textus Receptus, which differs from this text in places.',
	},
	{
		id: 'JH',
		testament: 'NT',
		language: 'grc',
		label: 'Statistical Restoration GNT read by {narrator}',
		narrator: 'Jonathan Hohstadt',
		versions: [ 'StatResGNT', 'grcsr2022eb' ],
		note: 'This recording reads the Statistical Restoration Greek New Testament, which differs from this text in places.',
	},
];

let gbtIndexPromise;
const timingsCache = new Map();

function fetchJson( url ) {
	return fetch( url ).then( ( response ) => {
		if ( ! response.ok ) {
			throw new Error( `Couldn't load ${ url } (${ response.status })` );
		}
		return response.json();
	} );
}

// Which books each recording has, e.g. { HEB: { testament: 'OT', books: [ 'Gen', ... ] } }
function getGbtIndex() {
	if ( ! gbtIndexPromise ) {
		gbtIndexPromise = fetchJson( `${ GBT_TIMINGS_PATH }/index.json` ).catch(
			( error ) => {
				gbtIndexPromise = null;
				throw error;
			}
		);
	}
	return gbtIndexPromise;
}

// A book's verse timings: an array of chapters, each an array of verse start
// times in seconds (null where a verse has none).
function getTimings( url ) {
	if ( ! timingsCache.has( url ) ) {
		timingsCache.set(
			url,
			fetchJson( url ).catch( ( error ) => {
				timingsCache.delete( url );
				throw error;
			} )
		);
	}
	return timingsCache.get( url );
}

// { verse number: start time } for one chapter, or null if it has no timings.
function toTimestamps( verses ) {
	if ( ! verses ) {
		return null;
	}
	const timestamps = {};
	verses.forEach( ( start, index ) => {
		if ( start !== null ) {
			timestamps[ index + 1 ] = start;
		}
	} );
	return timestamps;
}

function getGbtTimings( recording, bookCode ) {
	return getTimings(
		`${ GBT_TIMINGS_PATH }/${ recording }/${ bookCode }.json`
	);
}

function getGbtChapterUrl( recording, bookCode, chapter ) {
	return `${ GBT_BASE_URL }/${ recording.testament }/${
		recording.id
	}/${ bookCode }/${ String( chapter ).padStart( 3, '0' ) }.mp3`;
}

// Global Bible Tools use title-cased USFM codes, e.g. "Gen", "1Sa".
function getGbtBookCode( book ) {
	const code = USFM_CODES[ getBookIndex( book ) ];
	return code && titleCaseCode( code );
}

async function getGbtSources( version, book ) {
	const language = getVersionLanguage( version, book );
	const testament = isOldTestament( book ) ? 'OT' : 'NT';
	const bookCode = getGbtBookCode( book );
	const recordings = GBT_RECORDINGS.filter(
		( recording ) =>
			recording.language === language && recording.testament === testament
	);
	if ( ! recordings.length || ! bookCode ) {
		return [];
	}

	let index;
	try {
		index = await getGbtIndex();
	} catch ( error ) {
		console.warn( error );
		return [];
	}

	return recordings
		.filter( ( { id } ) => index[ id ]?.books.includes( bookCode ) )
		.map( ( recording ) => ( {
			id: `gbt:${ recording.id }`,
			label: recording.label,
			labelVars: { narrator: recording.narrator },
			type: 'file',
			note:
				recording.versions && ! recording.versions.includes( version )
					? recording.note
					: null,
			getChapter: async ( { book: chapterBook, chapter } ) => {
				const chapterBookCode = getGbtBookCode( chapterBook );
				const timings = await getGbtTimings(
					recording.id,
					chapterBookCode
				);
				const verses = timings[ chapter - 1 ];
				if ( ! verses ) {
					throw new Error( 'This chapter hasn’t been recorded yet.' );
				}

				const timestamps = toTimestamps( verses );

				return {
					url: getGbtChapterUrl(
						recording,
						chapterBookCode,
						chapter
					),
					timestamps,
				};
			},
		} ) );
}

/**
 * The files to save to listen to a book offline, or null if the recording
 * can't be saved (only our own Global Bible Tools copies can).
 *
 * @param {string} sourceId An audio source id, e.g. "gbt:HEB".
 * @param {string} book     A book name as used in references, e.g. "Genesis".
 * @return {Promise<Object|null>} { key, label, labelVars, book, urls, timingsUrl, indexUrl, bytes }
 */
export async function getOfflineBook( sourceId, book ) {
	const recording = GBT_RECORDINGS.find(
		( { id } ) => sourceId === `gbt:${ id }`
	);
	const bookCode = getGbtBookCode( book );
	if ( ! recording || ! bookCode ) {
		return null;
	}

	let index, timings;
	try {
		index = await getGbtIndex();
		if ( ! index[ recording.id ]?.books.includes( bookCode ) ) {
			return null;
		}
		timings = await getGbtTimings( recording.id, bookCode );
	} catch ( error ) {
		console.warn( error );
		return null;
	}

	return {
		key: `${ recording.id }/${ bookCode }`,
		label: recording.label,
		labelVars: { narrator: recording.narrator },
		book,
		urls: timings
			.map( ( verses, chapterIndex ) =>
				verses
					? getGbtChapterUrl( recording, bookCode, chapterIndex + 1 )
					: null
			)
			.filter( Boolean ),
		// Saved with the audio so verse timings work offline after an app update.
		timingsUrl: `${ GBT_TIMINGS_PATH }/${ recording.id }/${ bookCode }.json`,
		indexUrl: `${ GBT_TIMINGS_PATH }/index.json`,
		bytes: index[ recording.id ].sizes?.[ bookCode ] || 0,
	};
}

/**
 * The same as getOfflineBook, from the key it returns, e.g. "HEB/Gen".
 *
 * @param {string} key Recording id and book code.
 * @return {Promise<Object|null>} See getOfflineBook.
 */
export function getOfflineBookByKey( key ) {
	const [ recordingId, bookCode ] = key.split( '/' );
	const bookIndex = USFM_CODES.findIndex(
		( code ) => titleCaseCode( code ) === bookCode
	);
	if ( bookIndex === -1 ) {
		return Promise.resolve( null );
	}
	return getOfflineBook(
		`gbt:${ recordingId }`,
		bible.Data.books[ bookIndex ][ 0 ]
	);
}

/**
 * A voice on this device for a BCP 47 language, e.g. "en" or "zh-CN".
 * Voices can load after the page does, see onVoicesChanged.
 */
export function findSpeechVoice( lang ) {
	if ( typeof window === 'undefined' || ! window.speechSynthesis ) {
		return null;
	}

	const [ language, region ] = lang.toLowerCase().split( '-' );
	const voices = window.speechSynthesis.getVoices().filter( ( voice ) => {
		const [ voiceLanguage, voiceRegion ] = voice.lang
			.toLowerCase()
			.replace( '_', '-' )
			.split( '-' );
		return (
			voiceLanguage === language && ( ! region || voiceRegion === region )
		);
	} );

	return voices.find( ( voice ) => voice.default ) || voices[ 0 ] || null;
}

/**
 * The browser's own text to speech. Works offline with every version, and can
 * start at any verse, but quality and language coverage depend on the device.
 */
function getSpeechSources( version, book ) {
	const lang = toSpeechLanguage( getVersionLanguage( version, book ) );
	if ( ! findSpeechVoice( lang ) ) {
		return [];
	}

	return [
		{
			id: 'speech',
			label: 'Device voice (text to speech)',
			type: 'speech',
			lang,
		},
	];
}

/** All the audio sources for a version, best first */
export async function getAudioSources( version, book ) {
	if ( ! bible.Data.supportedVersions[ version ] ) {
		return [];
	}

	return [
		...getOpenBibleSources( version ),
		...( await getGbtSources( version, book ) ),
		...getSpeechSources( version, book ),
	];
}
