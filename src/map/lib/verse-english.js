import { isStrongs } from '../../lib/word.js';

// Often part of the wording of the words next to them.
const SMALL_WORDS = new Set(
	`a an the and but or nor for so if then when that which who whom whose what
	this these those there o
	of to unto in into on upon by from with at as out
	i me my mine thou thee thy thine ye you your he him his she her it its
	we us our they them their himself themselves
	shall shalt will wilt should shouldest would wouldest may mayest might must
	can could let do doth did didst
	have hast hath had hadst having be is are am art was wast were been being`
		.trim()
		.split( /\s+/ )
);

// These are tagged along with the words they go with.
const COMPANIONS = [ 'G3588', 'H853' ];

/**
 * @param {string=} lemma What part of a verse is tagged with in a Bible like the
 *                        KJV.
 * @return {string[]} The Strong's numbers of the words that it translates.
 */
export const getTaggedNumbers = ( lemma ) =>
	( lemma || '' )
		.split( ' ' )
		.filter(
			( number ) => isStrongs( number ) && ! COMPANIONS.includes( number )
		);

const isSmall = ( word ) => SMALL_WORDS.has( word.toLowerCase() );

// Take the small words off both ends, unless there'd be nothing left.
export const trimSmallWords = ( text ) => {
	const words = text
		.replaceAll( '–', '-' )
		.replace( /[^\p{L}\p{M}’'\- ]/gu, ' ' )
		.split( ' ' )
		.filter( Boolean );
	const first = words.findIndex( ( word ) => ! isSmall( word ) );
	if ( first === -1 ) {
		return words.join( ' ' );
	}
	const last = words.findLastIndex( ( word ) => ! isSmall( word ) );
	return words.slice( first, last + 1 ).join( ' ' );
};

const isOnlySmall = ( wording ) => wording.split( ' ' ).every( isSmall );

// The most letters to show in a label.
const MAX_LENGTH = 24;

const SENTENCE_END = /[.?!:]$/;

/**
 * Find what each word of a verse is translated as there.
 *
 * @param {Array=} verse The verse from a Bible tagged with Strong's numbers, each
 *                       part [ text, numbers ].
 * @return {Object} The different wordings for each number, in order. Numbers
 *                  the verse isn't tagged with aren't there.
 */
export function getVerseEnglish( verse ) {
	const found = new Map();
	let isStart = true;
	( verse || [] ).forEach( ( [ text, lemma ] ) => {
		const numbers = getTaggedNumbers( lemma );
		const wording = trimSmallWords( text );
		// "For" is only written that way at the start, but "God" always is.
		const [ first ] = wording.split( ' ' );
		const written =
			isStart && isSmall( first ) && ! [ 'I', 'O' ].includes( first )
				? wording[ 0 ].toLowerCase() + wording.slice( 1 )
				: wording;
		isStart = SENTENCE_END.test( text.trim() );
		if ( ! wording ) {
			return;
		}
		numbers.forEach( ( number ) => {
			found.set( number, [ ...( found.get( number ) || [] ), written ] );
		} );
	} );

	return Object.fromEntries(
		[ ...found ].map( ( [ number, wordings ] ) => {
			// Such as the "should" of "should not perish".
			const main = wordings.filter(
				( wording ) => ! isOnlySmall( wording )
			);
			return [ number, [ ...new Set( main.length ? main : wordings ) ] ];
		} )
	);
}

/**
 * Join a word's translations into a label that isn't too long.
 *
 * @param {string[]} wordings
 * @return {string} As many as fit, then an ellipsis if there's more.
 */
export function shortenWordings( wordings ) {
	const [ first, ...others ] = wordings;
	if ( first.length > MAX_LENGTH ) {
		const cut = first.slice( 0, MAX_LENGTH + 1 ).lastIndexOf( ' ' );
		return `${ first.slice( 0, cut > 0 ? cut : MAX_LENGTH ) }…`;
	}
	let label = first;
	for ( const wording of others ) {
		if ( label.length + wording.length + 2 > MAX_LENGTH ) {
			return `${ label }…`;
		}
		label += `, ${ wording }`;
	}
	return label;
}
