/**
 * Downloads the verse timings for the Global Bible Tools Hebrew and Greek
 * recordings and saves them as JSON in public/audio-timings.
 *
 * The recordings are copied to our S3 bucket by scripts/mirror-gbt-audio.sh
 * and served through CloudFront. Keeping the timings in the app means the
 * player can use them without any CORS setup. Run this again after mirroring
 * new or updated recordings:
 *
 *   node scripts/fetch-gbt-audio-timings.js
 *
 * Each output file is an array of chapters, each an array of verse start
 * times in seconds (null where a verse has no timing). A missing chapter
 * (null) means the chapter hasn't been recorded.
 * index.json lists the books available for each recording, and the total size
 * of each book's MP3s in bytes, which the app shows before an offline download.
 */
import { Buffer } from 'buffer';
import { mkdirSync, writeFileSync } from 'fs';

// Our CloudFront copy, so the timings match the files sync.bible plays.
const BASE_URL = 'https://d27klxkmkurpui.cloudfront.net/audio/v1';
const OUTPUT_DIR = './public/audio-timings/gbt';
const RECORD_SIZE = 11;
// Recordings we don't have permission to host. PCR (Christophe Rico) is awaiting
// permission from the Polis Institute; keep this in step with mirror-gbt-audio.sh.
const EXCLUDED_RECORDINGS = [ 'PCR' ];
const BOOKS = [
	'Gen',
	'Exo',
	'Lev',
	'Num',
	'Deu',
	'Jos',
	'Jdg',
	'Rut',
	'1Sa',
	'2Sa',
	'1Ki',
	'2Ki',
	'1Ch',
	'2Ch',
	'Ezr',
	'Neh',
	'Est',
	'Job',
	'Psa',
	'Pro',
	'Ecc',
	'Sng',
	'Isa',
	'Jer',
	'Lam',
	'Ezk',
	'Dan',
	'Hos',
	'Jol',
	'Amo',
	'Oba',
	'Jon',
	'Mic',
	'Nam',
	'Hab',
	'Zep',
	'Hag',
	'Zec',
	'Mal',
	'Mat',
	'Mrk',
	'Luk',
	'Jhn',
	'Act',
	'Rom',
	'1Co',
	'2Co',
	'Gal',
	'Eph',
	'Php',
	'Col',
	'1Th',
	'2Th',
	'1Ti',
	'2Ti',
	'Tit',
	'Phm',
	'Heb',
	'Jas',
	'1Pe',
	'2Pe',
	'1Jn',
	'2Jn',
	'3Jn',
	'Jud',
	'Rev',
];

// Each record is: book (u8), chapter (u8), verse (u8), start (u32, 1/100s), end (u32, 1/100s).
function decodeTimings( buffer ) {
	const chapters = [];
	for (
		let offset = 0;
		offset + RECORD_SIZE <= buffer.length;
		offset += RECORD_SIZE
	) {
		const chapter = buffer[ offset + 1 ];
		const verse = buffer[ offset + 2 ];
		const start = buffer.readUInt32BE( offset + 3 ) / 100;
		if ( chapter < 1 || verse < 1 ) {
			continue;
		}

		chapters[ chapter - 1 ] = chapters[ chapter - 1 ] || [];
		chapters[ chapter - 1 ][ verse - 1 ] = start;
	}

	return Array.from( chapters, ( verses ) =>
		verses ? Array.from( verses, ( start ) => start ?? null ) : null
	);
}

// Some chapters have timings but no recording, so check each file exists.
// Returns the file's size in bytes, or 0 if it doesn't exist.
async function audioSize( url ) {
	const response = await fetch( url, { headers: { Range: 'bytes=0-0' } } );
	if ( ! response.ok ) {
		return 0;
	}
	// e.g. "bytes 0-0/1456483"
	const total = ( response.headers.get( 'content-range' ) || '' ).split(
		'/'
	)[ 1 ];
	return parseInt( total, 10 ) || 0;
}

async function main() {
	const manifest = await fetch( `${ BASE_URL }/manifest.jsonl` ).then(
		( response ) => response.text()
	);
	const books = manifest
		.split( '\n' )
		.filter( Boolean )
		.map( ( line ) => JSON.parse( line ) )
		// Book entries look like "OT/HEB/Gen".
		.filter( ( { id } ) => id.split( '/' ).length === 3 );

	const index = {};
	for ( const { id } of books ) {
		const [ testament, recording, book ] = id.split( '/' );
		if (
			! BOOKS.includes( book ) ||
			EXCLUDED_RECORDINGS.includes( recording )
		) {
			continue;
		}

		const response = await fetch( `${ BASE_URL }/${ id }/timings.bin` );
		if ( ! response.ok ) {
			console.warn( `No timings for ${ id } (${ response.status })` );
			continue;
		}

		const timings = decodeTimings(
			Buffer.from( await response.arrayBuffer() )
		);
		let bookSize = 0;
		const chapters = await Promise.all(
			timings.map( async ( verses, index ) => {
				if ( ! verses ) {
					return null;
				}
				const file = String( index + 1 ).padStart( 3, '0' ) + '.mp3';
				const size = await audioSize(
					`${ BASE_URL }/${ id }/${ file }`
				);
				bookSize += size;
				return size ? verses : null;
			} )
		);
		if ( ! chapters.some( Boolean ) ) {
			console.warn( `Empty timings for ${ id }` );
			continue;
		}

		mkdirSync( `${ OUTPUT_DIR }/${ recording }`, { recursive: true } );
		writeFileSync(
			`${ OUTPUT_DIR }/${ recording }/${ book }.json`,
			JSON.stringify( chapters )
		);

		index[ recording ] = index[ recording ] || {
			testament,
			books: [],
			sizes: {},
		};
		index[ recording ].books.push( book );
		index[ recording ].sizes[ book ] = bookSize;
		console.log( `Saved ${ id }` );
	}

	writeFileSync( `${ OUTPUT_DIR }/index.json`, JSON.stringify( index ) );
}

main();
