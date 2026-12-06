// Every word of the Bible as a 4 × 4 block, drawn on one canvas. Hundreds
// of thousands of elements made every highlight repaint the whole page, so
// the blocks are drawn instead, and a change repaints only its own blocks.

import bible from '../data/bible.js';
import tinycolor from 'tinycolor2';
import { getStrongsColor } from '../components/strongs-color.js';
import stripPointing from '../lib/strip-pointing.js';

const grid = document.getElementById( 'grid' );
const canvas = document.getElementById( 'canvas' );
const unlitProbe = document.getElementById( 'unlit' );
const books = document.getElementById( 'books' );
const pills = document.getElementById( 'pills' );
const tooltip = document.getElementById( 'tooltip' );
const context = canvas.getContext( '2d' );

const STRONGS = /^[HG]\d+$/;
// A block is 4 × 4 device pixels.
const CELL = 4;

const counts = new Map();
let dictionary = {};
let original;
// In grid order: each word's token (e.g. `Hc/H559`) and its own number.
const tokens = [];
const mains = [];
// Every number's blocks, prefixes included.
const blocksOf = new Map();
// One entry per verse, in grid order, so a block's index finds its verse.
const verses = [];
// Where each book's first word is, in grid order.
const bookStarts = [];
let pinned = new Set();
let lit;
let columns = 1;

// The word's own Strong's number: the last part that is a full number, so
// `Hc/H559` is H559. A bare prefix (`Hl`) stands for itself.
const mainNumber = ( token ) =>
	token.split( '/' ).findLast( ( part ) => STRONGS.test( part ) ) ?? token;

const describe = ( number ) => {
	const entry = dictionary[ number ];
	const count = ( counts.get( number ) ?? 0 ).toLocaleString();
	return entry
		? `${ number } ${ entry.lemma } (${
				entry.xlit ?? entry.translit
		  }) · ${ count } words`
		: `${ number } · ${ count } words`;
};

// The same colour the main app gives this Strong's number.
const colourOf = ( number ) =>
	getStrongsColor( parseInt( number.slice( 1 ), 10 ) );

// The colour of an unlit block, from the page's theme.
const unlitColour = () => getComputedStyle( unlitProbe ).backgroundColor;

const fillBlock = ( index ) => {
	context.fillRect(
		( index % columns ) * CELL,
		Math.floor( index / columns ) * CELL,
		CELL,
		CELL
	);
};

// Paint a block as it is when nothing is hovered: in the colour of the first
// listed number it has, or unlit.
const paintResting = ( index, unlit ) => {
	const number = tokens[ index ]
		.split( '/' )
		.find( ( part ) => pinned.has( part ) );
	context.fillStyle = number ? colourOf( number ) : unlit;
	fillBlock( index );
};

const paintNumber = ( number ) => {
	context.fillStyle = colourOf( number );
	for ( const index of blocksOf.get( number ) ?? [] ) {
		fillBlock( index );
	}
};

const restNumber = ( number ) => {
	const unlit = unlitColour();
	for ( const index of blocksOf.get( number ) ?? [] ) {
		paintResting( index, unlit );
	}
};

// Each book's short name in the margin, level with the row its first word is
// on, with a tick marking that row exactly. Short books can start a row or
// two apart, so a name that would overlap the one above moves down just
// enough to clear it, and names near the end move up to stay in the margin.
const placeBookNames = ( ratio ) => {
	books.style.height = canvas.style.height;
	const height = canvas.height / ratio;
	const tops = bookStarts.map( ( { start, tick } ) => {
		const top = ( Math.floor( start / columns ) * CELL ) / ratio;
		tick.style.top = top + 'px';
		return top;
	} );

	let clearFrom = 0;
	bookStarts.forEach( ( { label }, i ) => {
		tops[ i ] = Math.max( tops[ i ], clearFrom );
		clearFrom = tops[ i ] + label.offsetHeight;
	} );
	let clearTo = height;
	for ( let i = bookStarts.length - 1; i >= 0; i-- ) {
		const { label } = bookStarts[ i ];
		tops[ i ] = Math.min( tops[ i ], clearTo - label.offsetHeight );
		clearTo = tops[ i ];
		label.style.top = tops[ i ] + 'px';
	}
};

const draw = () => {
	const ratio = window.devicePixelRatio || 1;
	const width = grid.clientWidth - books.offsetWidth;
	columns = Math.max( 1, Math.floor( ( width * ratio ) / CELL ) );
	const rows = Math.ceil( tokens.length / columns );
	canvas.width = columns * CELL;
	canvas.height = rows * CELL;
	canvas.style.width = canvas.width / ratio + 'px';
	canvas.style.height = canvas.height / ratio + 'px';
	placeBookNames( ratio );

	// Unlit blocks fill every row; the last row only part way.
	context.fillStyle = unlitColour();
	const fullRows = Math.floor( tokens.length / columns );
	context.fillRect( 0, 0, canvas.width, fullRows * CELL );
	context.fillRect(
		0,
		fullRows * CELL,
		( tokens.length % columns ) * CELL,
		CELL
	);

	for ( const number of pinned ) {
		paintNumber( number );
	}
	if ( lit ) {
		paintNumber( lit );
	}
};

const light = ( number ) => {
	if ( number === lit ) {
		return;
	}
	const previous = lit;
	lit = number;
	if ( previous ) {
		restNumber( previous );
	}
	if ( number ) {
		paintNumber( number );
	}
};

// The same trash icon as the main app's word pills.
const REMOVE_ICON =
	'<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.984 3.984v2.016h-13.969v-2.016h3.469l1.031-0.984h4.969l1.031 0.984h3.469zM6 18.984v-12h12v12c0 1.078-0.938 2.016-2.016 2.016h-7.969c-1.078 0-2.016-0.938-2.016-2.016z"></path></svg>';

// A pill per selected number, in the order they were picked.
const renderPills = () => {
	pills.replaceChildren(
		...[ ...pinned ].map( ( number ) => {
			const colour = colourOf( number );
			const pill = document.createElement( 'span' );
			pill.className = 'pill';
			pill.dataset.number = number;
			pill.style.background = colour;
			pill.style.color = tinycolor( colour ).isDark() ? '#fff' : '#000';
			const lemma = dictionary[ number ]?.lemma;
			pill.textContent = lemma
				? `${ stripPointing( lemma ) } ${ number }`
				: number;
			pill.title = describe( number );

			const remove = document.createElement( 'button' );
			remove.type = 'button';
			remove.className = 'remove-pill';
			remove.title = remove.ariaLabel = `Remove ${ number }`;
			remove.innerHTML = REMOVE_ICON;
			remove.addEventListener( 'click', () => unpin( number ) );
			pill.append( remove );
			return pill;
		} )
	);
	pills.classList.toggle( 'is-empty', pinned.size === 0 );

	// Keep the selection in the address, as `?strongs=H430+H3068` (the same
	// parameter as the word tree), so it survives a reload or can be shared.
	const url = new URL( window.location );
	if ( pinned.size ) {
		url.searchParams.set( 'strongs', [ ...pinned ].join( ' ' ) );
	} else {
		url.searchParams.delete( 'strongs' );
	}
	window.history.replaceState( null, '', url );
};

// A selected number stays lit in its own colour.
const pin = ( number ) => {
	if ( pinned.has( number ) ) {
		return;
	}
	pinned.add( number );
	paintNumber( number );
	renderPills();
};

const unpin = ( number ) => {
	// Its pill, which the mouse is on, is about to go.
	if ( lit === number ) {
		light();
	}
	pinned.delete( number );
	restNumber( number );
	if ( lit ) {
		paintNumber( lit );
	}
	renderPills();
};

pills.addEventListener( 'mouseover', ( event ) => {
	light( event.target.closest( '.pill' )?.dataset.number );
} );
pills.addEventListener( 'mouseleave', () => light() );

// The verse a block belongs to: the last verse starting at or before it.
const verseAt = ( index ) => {
	let low = 0;
	let high = verses.length - 1;
	while ( low < high ) {
		const middle = Math.ceil( ( low + high ) / 2 );
		if ( verses[ middle ].start <= index ) {
			low = middle;
		} else {
			high = middle - 1;
		}
	}
	return verses[ low ];
};

// The block under the mouse, or -1 past the last word.
const blockAt = ( event ) => {
	const ratio = window.devicePixelRatio || 1;
	const column = Math.floor( ( event.offsetX * ratio ) / CELL );
	const row = Math.floor( ( event.offsetY * ratio ) / CELL );
	const index = row * columns + column;
	return column < columns && index < tokens.length ? index : -1;
};

const showTooltip = ( index, event ) => {
	const { book, chapter, verse, start } = verseAt( index );
	// original.json lines up word for word with lemmas.json. Its `/` marks
	// a Hebrew prefix, which reads better joined on.
	const word =
		original?.[ book ]?.[ chapter ]?.[ verse ]?.[ index - start ]?.[ 0 ];
	tooltip.textContent = `${
		word ? word.replaceAll( '/', '' ) + ' · ' : ''
	}${ book } ${ chapter + 1 }:${ verse + 1 }\n${ describe(
		mains[ index ]
	) }`;
	tooltip.style.transform = `translate(${ event.clientX + 12 }px, ${
		event.clientY + 12
	}px)`;
	tooltip.hidden = false;
};

const hideHover = () => {
	light();
	tooltip.hidden = true;
};

canvas.addEventListener( 'mousemove', ( event ) => {
	const index = blockAt( event );
	if ( index < 0 ) {
		hideHover();
		return;
	}
	light( mains[ index ] );
	showTooltip( index, event );
} );
canvas.addEventListener( 'mouseleave', hideHover );

// Clicking a block selects its word's Strong's number.
canvas.addEventListener( 'click', ( event ) => {
	const index = blockAt( event );
	if ( index >= 0 ) {
		pin( mains[ index ] );
	}
} );

// Load the words, then the dictionary, then the original text, each
// adding to the page as it arrives.
const load = async () => {
	const lemmas = await fetch( '../data/lemmas.json' ).then( ( r ) =>
		r.json()
	);

	// lemmas.json keeps its books out of order, so walk them Genesis to Revelation.
	for ( const book of bible.Data.allBooks ) {
		const chapters = lemmas[ book ] ?? [];
		const label = document.createElement( 'span' );
		label.className = 'book';
		// The app's short name, e.g. Gen; the full one shows on hover.
		label.textContent =
			bible.Data.books.find( ( names ) => names[ 0 ] === book )?.[ 1 ] ??
			book;
		label.title = book;
		const tick = document.createElement( 'span' );
		tick.className = 'book-tick';
		books.append( label, tick );
		bookStarts.push( { label, tick, start: tokens.length } );
		chapters.forEach( ( chapterVerses, chapter ) => {
			chapterVerses.forEach( ( words, verse ) => {
				verses.push( { book, chapter, verse, start: tokens.length } );
				for ( const token of words ?? [] ) {
					const index = tokens.length;
					tokens.push( token );
					mains.push( mainNumber( token ) );
					for ( const part of token.split( '/' ) ) {
						counts.set( part, ( counts.get( part ) ?? 0 ) + 1 );
						if ( ! blocksOf.has( part ) ) {
							blocksOf.set( part, [] );
						}
						blocksOf.get( part ).push( index );
					}
				}
			} );
		} );
	}

	// Start with the numbers in the address selected, e.g. from the main app.
	for ( const number of new URLSearchParams( window.location.search )
		.get( 'strongs' )
		?.split( /[\s,]+/ ) ?? [] ) {
		// Upper-case only the first letter, so a Hebrew prefix like `Hc` stays.
		const normalised = number.charAt( 0 ).toUpperCase() + number.slice( 1 );
		if ( blocksOf.has( normalised ) ) {
			pinned.add( normalised );
		}
	}
	renderPills();
	draw();

	// Redraw when the space or the theme changes.
	new ResizeObserver( draw ).observe( grid );
	window
		.matchMedia( '(prefers-color-scheme: dark)' )
		.addEventListener( 'change', draw );

	dictionary = await fetch( '../data/strongsDictionary.json' ).then( ( r ) =>
		r.json()
	);
	renderPills();

	// The Hebrew and Greek text, for the hover tooltip. Until it arrives the
	// tooltip shows just the reference.
	original = (
		await fetch( '../bibles/original.json' ).then( ( r ) => r.json() )
	).books;
};

load();
