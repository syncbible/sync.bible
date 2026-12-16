import bible from '../data/bible.js';
import { isVerse } from './map-address.js';
import { getReferenceText } from './reference.js';
import stripPointing from './strip-pointing.js';
import { COMPANIONS, trimSmallWords } from './verse-english.js';
import { getVerseId } from './verse-map.js';

const NUMBER = /^[HG]\d+$/;
const MAX_VERSES = 3;
const MAX_WORDS = 8;

const simplify = ( text = '' ) =>
	stripPointing( text )
		.toLowerCase()
		.replace( /[^\p{L}\p{N} ]/gu, '' )
		.trim();

const addTo = ( counts, key, strongs ) => {
	if ( ! counts.has( key ) ) {
		counts.set( key, new Map() );
	}
	const numbers = counts.get( key );
	numbers.set( strongs, ( numbers.get( strongs ) || 0 ) + 1 );
};

const forEachVerse = ( books, callback ) =>
	Object.values( books ).forEach( ( chapters ) =>
		chapters.forEach( ( verses ) =>
			verses.forEach( ( words ) => callback( words || [] ) )
		)
	);

/**
 * Get the words of the Hebrew and Greek text ready to be searched.
 *
 * @param {Object} data
 * @param {Object} data.text         The books from original.json.
 * @param {Object} data.translation  The books of a Bible tagged with Strong's
 *                                   numbers.
 * @param {Object} data.dictionary   Strong's dictionary, by number.
 * @param {Object} data.usualEnglish The usual English for each number.
 * @return {Object} An index for searchMap.
 */
export function indexWords( { text, translation, dictionary, usualEnglish } ) {
	// How many verses each number is in.
	const uses = new Map();
	// What's typed => the numbers it's for, with how often it's used for each.
	const written = new Map();
	const english = new Map();

	forEachVerse( text, ( words ) => {
		const inVerse = new Set();
		words.forEach( ( [ form, lemma = '' ] ) =>
			lemma
				.split( '/' )
				.filter( ( number ) => NUMBER.test( number ) )
				.forEach( ( number ) => {
					inVerse.add( number );
					addTo(
						written,
						form.replaceAll( '/', '' ).toLowerCase(),
						number
					);
				} )
		);
		inVerse.forEach( ( number ) =>
			uses.set( number, ( uses.get( number ) || 0 ) + 1 )
		);
	} );
	forEachVerse( translation, ( words ) =>
		words.forEach( ( [ phrase, lemma ] ) => {
			const numbers = ( lemma || '' )
				.split( ' ' )
				.filter(
					( number ) =>
						uses.has( number ) && ! COMPANIONS.includes( number )
				);
			if ( numbers.length ) {
				trimSmallWords( phrase )
					.toLowerCase()
					.split( ' ' )
					.filter( Boolean )
					.forEach( ( word ) =>
						numbers.forEach( ( number ) =>
							addTo( english, word, number )
						)
					);
			}
		} )
	);

	const addAll = ( counts, key, number ) => {
		if ( ! key ) {
			return;
		}
		if ( ! counts.has( key ) ) {
			counts.set( key, new Map() );
		}
		// As if every use were written or translated that way.
		counts.get( key ).set( number, uses.get( number ) );
	};
	uses.forEach( ( _, number ) => {
		const entry = dictionary[ number ];
		addAll( written, simplify( entry?.lemma ), number );
		addAll( written, simplify( entry?.translit || entry?.xlit ), number );
		( usualEnglish[ number ] || '' )
			.toLowerCase()
			.split( ' ' )
			.forEach( ( word ) => addAll( english, word, number ) );
	} );
	return { uses, written, english, dictionary, usualEnglish };
}

// The numbers for a key, or for everything that starts with it.
const lookUp = ( counts, key, isPart ) => {
	if ( ! isPart ) {
		return counts.get( key ) || new Map();
	}
	const found = new Map();
	counts.forEach( ( numbers, other ) => {
		if ( other.startsWith( key ) ) {
			numbers.forEach( ( count, number ) =>
				found.set( number, ( found.get( number ) || 0 ) + count )
			);
		}
	} );
	return found;
};

// The numbers for a search, the most used first. Only the last word of it can
// be part of one.
const findWords = ( query, { uses, written, english }, isPart ) => {
	const strongs = query.toUpperCase();
	if ( /^[HG]\d+$/.test( strongs ) ) {
		return [ ...uses ]
			.filter( ( [ number ] ) =>
				isPart ? number.startsWith( strongs ) : number === strongs
			)
			.sort( ( [ , a ], [ , b ] ) => b - a )
			.map( ( [ number ] ) => number );
	}
	const words = query.toLowerCase().split( /\s+/ );
	const inEnglish = words
		.map( ( word, index ) =>
			lookUp( english, word, isPart && index === words.length - 1 )
		)
		// Only the ones that every word is used for.
		.reduce(
			( all, numbers ) =>
				new Map(
					[ ...all ]
						.filter( ( [ number ] ) => numbers.has( number ) )
						.map( ( [ number, count ] ) => [
							number,
							Math.min( count, numbers.get( number ) ),
						] )
				)
		);
	const found = new Map( inEnglish );
	const simple = simplify( query );
	if ( simple ) {
		lookUp( written, simple, isPart ).forEach( ( count, number ) =>
			found.set( number, ( found.get( number ) || 0 ) + count )
		);
	}
	return [ ...found ]
		.sort( ( [ , a ], [ , b ] ) => b - a )
		.map( ( [ number ] ) => number );
};

const ROMAN = { 1: 'i', 2: 'ii', 3: 'iii' };

// The verses a search could mean, when only the start of a book is needed.
const findVerses = ( query ) => {
	const parts = query
		.toLowerCase()
		.match( /^([123]?\s*[a-z][a-z ]*?)\s*(?:(\d+)(?:[\s:.,v]+(\d+))?)?$/ );
	if ( ! parts ) {
		return [];
	}
	const name = parts[ 1 ].replace(
		/^([123])\s*/,
		( _, number ) => `${ ROMAN[ number ] } `
	);
	if ( name.length < 2 ) {
		return [];
	}
	const getMatches = ( isMatch ) =>
		bible.Data.books.filter( ( names ) =>
			names.some( ( other ) => isMatch( other.toLowerCase() ) )
		);
	const found = [
		...new Set( [
			...getMatches( ( other ) => other === name ),
			...getMatches( ( other ) => other.startsWith( name ) ),
		] ),
	];
	return found
		.map( ( [ book ] ) => ( {
			book,
			chapter: Number( parts[ 2 ] || 1 ),
			verse: Number( parts[ 3 ] || 1 ),
		} ) )
		.filter( isVerse )
		.slice( 0, MAX_VERSES );
};

/**
 * Find verses and words to add to the map.
 *
 * @param {string} text  What's been typed: a verse, or a word in English, Greek
 *                       or Hebrew, or its Strong's number.
 * @param {Object} index From indexWords.
 * @return {Array} The best few, each { id, type, label }, where type is 'verse'
 *                 or 'word'. Words also have their usual english, and count,
 *                 how many verses they're in.
 */
export function searchMap( text, index ) {
	const query = text.trim();
	if ( ! query ) {
		return [];
	}
	const words = [
		...new Set( [
			...findWords( query, index, false ),
			// One letter would be the start of too much.
			...( query.length > 1 ? findWords( query, index, true ) : [] ),
		] ),
	].slice( 0, MAX_WORDS );
	return [
		...findVerses( query ).map( ( reference ) => ( {
			id: getVerseId( reference ),
			type: 'verse',
			label: getReferenceText( reference ),
		} ) ),
		...words.map( ( id ) => ( {
			id,
			type: 'word',
			label: index.dictionary[ id ]?.lemma || id,
			english: index.usualEnglish[ id ],
			count: index.uses.get( id ),
		} ) ),
	];
}
