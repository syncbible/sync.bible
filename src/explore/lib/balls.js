// What each word's ball looks like. One colour isn't enough to tell thousands
// of words apart, so each ball has a second colour in its middle.
import { isStrongs } from '../../lib/word.js';

const HUES = [ 25, 55, 95, 145, 195, 245, 295, 345 ];
const OUTER = [ 0.84, 0.65, 0.45 ].flatMap( ( lightness ) =>
	HUES.map( ( hue ) => `oklch(${ lightness } 0.16 ${ hue })` )
);
const INNER = [
	...HUES.map( ( hue ) => `oklch(0.67 0.18 ${ hue })` ),
	'#fff',
	'#111',
];

/**
 * @param {string} strongs A word's Strong's number.
 * @return {Object} { outer, inner }, its ball's two colours. They're always the
 *                  same for a word. A few words have to share them.
 */
export function getBall( strongs ) {
	const number = isStrongs( strongs ) ? Number( strongs.slice( 1 ) ) : 0;
	// Spread out, as words with numbers near each other are often related, and
	// so often together. Hebrew numbers go up to about 8,700.
	const index =
		( ( strongs.startsWith( 'G' ) ? number + 9000 : number ) * 67 ) %
		( OUTER.length * INNER.length );
	return {
		outer: OUTER[ index % OUTER.length ],
		inner: INNER[ Math.floor( index / OUTER.length ) ],
	};
}

/**
 * @param {string[]} words  A verse's words.
 * @param {string[]} shared Those it shares with another verse.
 * @return {string[]} The words, with the shared ones first.
 */
export const sortShared = ( words, shared ) => [
	...words.filter( ( strongs ) => shared.includes( strongs ) ),
	...words.filter( ( strongs ) => ! shared.includes( strongs ) ),
];
