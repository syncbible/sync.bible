// How the map's nodes look and how much room they take up.

// Internal
import stripPointing from '../../lib/strip-pointing.js';
import { getStrongsColor } from '../../components/strongs-color.js';

// About the width of a letter in a label, to make room for long words.
const LETTER_WIDTH = 10;
const ENGLISH_LETTER_WIDTH = 7.5;
const VERSE_LETTER_WIDTH = 7.5;
// What the line of English adds to a label.
export const ENGLISH_HEIGHT = 18;
// The button under a word's label for more of its verses.
export const MORE_WIDTH = 136;
export const MORE_HEIGHT = 22;
// What it adds to a label, with the gap above it.
export const MORE_ROOM = MORE_HEIGHT + 6;
export const NODE_RADIUS = 10;
export const VERSE_RADIUS = 6;

const getLabelWidth = ( { forms, english = '' } ) =>
	Math.max(
		forms[ 0 ].length * LETTER_WIDTH,
		english.length * ENGLISH_LETTER_WIDTH
	);

// The room a node and its label take up, around where the node is.
export const getRoom = ( { type, label, forms, english, left, isAbove } ) => {
	if ( type === 'word' ) {
		const height =
			52 + ( english ? ENGLISH_HEIGHT : 0 ) + ( left ? MORE_ROOM : 0 );
		return {
			width: Math.max(
				left ? MORE_WIDTH : 60,
				getLabelWidth( { forms, english } )
			),
			top: isAbove ? -height : -12,
			bottom: isAbove ? 12 : height,
		};
	}
	return {
		width: label.length * VERSE_LETTER_WIDTH,
		top: isAbove ? -26 : -8,
		bottom: isAbove ? 8 : 26,
	};
};

export const wordColor = ( strongs ) =>
	getStrongsColor( strongs ? strongs.substring( 1 ) : '' );

// What a word or verse is called in the header, and the page's title.
export const getName = ( { type, label, strongs, forms, english } ) =>
	type === 'word'
		? [ stripPointing( forms[ 0 ] ), english, strongs ]
				.filter( Boolean )
				.join( ' ' )
		: label;
