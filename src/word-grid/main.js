// Every word of the Bible as a block, drawn on one canvas. Hundreds of
// thousands of elements made every highlight repaint the whole page, so the
// blocks are drawn instead, and a change repaints only its own blocks.
//
// The grid zooms, from a few pixels a word to blocks big enough to hold the
// word's text. A canvas tall enough for every word at that size is far past
// what browsers allow, so the canvas covers only the visible part of the grid
// and is redrawn as it scrolls, with a sizer giving the grid its full height.

import bible from '../data/bible.js';
import tinycolor from 'tinycolor2';
import { getStrongsColor } from '../components/strongs-color.js';
import stripPointing from '../lib/strip-pointing.js';
import { stripTags } from '../lib/strip-tags.js';
import versionsByTongue from '../lib/versions-by-tongue.js';

const grid = document.getElementById( 'grid' );
const canvas = document.getElementById( 'canvas' );
const sizer = document.getElementById( 'sizer' );
const unlitProbe = document.getElementById( 'unlit' );
const pills = document.getElementById( 'pills' );
const tooltip = document.getElementById( 'tooltip' );
const zoomRange = document.getElementById( 'zoom-range' );
const versionSelect = document.getElementById( 'version' );
const context = canvas.getContext( '2d' );
// For measuring words without touching the canvas's own font.
const measurer = document.createElement( 'canvas' ).getContext( '2d' );

const STRONGS = /^[HG]\d+$/;
// Block sizes, in device pixels.
const DEFAULT_CELL = 4;
const MIN_CELL = 2;
const MAX_CELL = 320;
// A step of the zoom buttons and keys.
const ZOOM_STEP = 1.5;
// Words are drawn once they would be at least this big, in CSS pixels.
const MIN_TEXT = 6;
// The Strong's number joins the word once blocks are this big, in CSS pixels.
const NUMBER_FROM = 56;
const FONT =
	'"SBL Hebrew", "Ezra SIL", "SBL Greek", "Gentium Plus", "Times New Roman", serif';
const MEASURE_SIZE = 100;

const DEFAULT_VERSION = 'original';
// The versions tagged with Strong's numbers, which are the ones the grid can
// colour.
const VERSIONS = Object.keys( bible.Data.supportedVersions ).filter(
	( version ) => bible.Data.supportedVersions[ version ].strongs
);
let version = DEFAULT_VERSION;
// Counts version loads, so a slow one that is overtaken is dropped.
let loads = 0;

const counts = new Map();
let dictionary = {};
// In grid order: each word's Strong's numbers (e.g. [ 'Hc', 'H559' ], or
// none for an untagged word), its own number, and once the text arrives,
// the word itself.
const tokens = [];
const mains = [];
let words;
// Every number's blocks, prefixes included, in grid order.
const blocksOf = new Map();
// One entry per verse, in grid order, so a block's index finds its verse.
const verses = [];
let pinned = new Set();
let lit;

// The zoom, kept unrounded so small steps (a trackpad pinch) add up.
let scale = DEFAULT_CELL;
let cell = DEFAULT_CELL;
let ratio = 1;
let columns = 1;
// How far the grid is scrolled, in device pixels.
let scrolled = 0;
// The space between blocks, once they are big enough to hold words.
let gap = 0;
let unlit;
let unlitInk;
const inks = new Map();
const widths = new Map();

// The word's own Strong's number: the last part that is a full number, so
// `Hc/H559` is H559, and the KJV's `H853 H1254` is H1254. A bare prefix
// (`Hl`) stands for itself, and an untagged word has none.
const mainNumber = ( parts ) =>
	parts.findLast( ( part ) => STRONGS.test( part ) ) ?? parts.at( -1 ) ?? '';

// Translations write their numbers in many ways: `H853 H1254`, `H0430`,
// `G01722`, `addedH430`, `H1961H1961`, `H2050b`, `G1510.7.3`, or bare `3117`
// in a book of the Old Testament. Each becomes a plain number like H430;
// markers like `added` and `dvnNm` are dropped.
const NUMBER_IN_TAG = /(?<![\d.])([HG]?)0*(\d+)/g;
const parseTags = ( tags, testament ) => {
	const parts = [];
	for ( const [ , letter, digits ] of String( tags ?? '' ).matchAll(
		NUMBER_IN_TAG
	) ) {
		if ( digits !== '0' ) {
			parts.push( ( letter || testament ) + digits );
		}
	}
	return parts;
};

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

// Black or white, whichever reads better on a block of this colour.
const inkOn = ( colour ) => {
	if ( colour === unlit ) {
		return unlitInk;
	}
	if ( ! inks.has( colour ) ) {
		inks.set( colour, tinycolor( colour ).isDark() ? '#fff' : '#000' );
	}
	return inks.get( colour );
};

// A word's width at MEASURE_SIZE, so it can be scaled to fit its block.
const widthOf = ( text ) => {
	if ( ! widths.has( text ) ) {
		measurer.font = `${ MEASURE_SIZE }px ${ FONT }`;
		widths.set( text, measurer.measureText( text ).width );
	}
	return widths.get( text );
};

// The first and one past the last block on screen.
const visible = () => {
	const first = Math.floor( scrolled / cell ) * columns;
	const last = Math.ceil( ( scrolled + canvas.height ) / cell ) * columns;
	return [ first, Math.min( tokens.length, last ) ];
};

// The first position in a sorted list at or after the value.
const lowerBound = ( list, value ) => {
	let low = 0;
	let high = list.length;
	while ( low < high ) {
		const middle = ( low + high ) >> 1;
		if ( list[ middle ] < value ) {
			low = middle + 1;
		} else {
			high = middle;
		}
	}
	return low;
};

// A number's blocks that are on screen.
const visibleBlocksOf = function* ( number ) {
	const blocks = blocksOf.get( number ) ?? [];
	const [ first, last ] = visible();
	for (
		let at = lowerBound( blocks, first );
		at < blocks.length && blocks[ at ] < last;
		at++
	) {
		yield blocks[ at ];
	}
};

// A block's colour: the hovered number's if it has it, else the first
// selected number it has, else unlit.
const colourAt = ( index ) => {
	const parts = tokens[ index ];
	if ( lit && parts.includes( lit ) ) {
		return colourOf( lit );
	}
	const number = parts.find( ( part ) => pinned.has( part ) );
	return number ? colourOf( number ) : unlit;
};

// The word's text, or its number until the original text arrives.
const textOf = ( index ) => words?.[ index ] || mains[ index ];

// A phrase split in two at the space nearest its middle, for translations
// that give several words to one Strong's number ("In the beginning").
const splits = new Map();
const splitInTwo = ( text ) => {
	if ( ! splits.has( text ) ) {
		let best;
		for (
			let at = text.indexOf( ' ' );
			at > 0;
			at = text.indexOf( ' ', at + 1 )
		) {
			const lines = [ text.slice( 0, at ), text.slice( at + 1 ) ];
			const widest = Math.max( ...lines.map( widthOf ) );
			if ( ! best || widest < best.widest ) {
				best = { lines, widest };
			}
		}
		splits.set( text, best );
	}
	return splits.get( text );
};

const writeWord = ( index, x, y, size, ink ) => {
	const inner = size - gap;
	const showNumber = inner / ratio >= NUMBER_FROM && words && mains[ index ];
	const text = textOf( index );
	if ( ! text ) {
		return;
	}
	// One line, or two if that lets the text be bigger.
	let lines = [ text ];
	let fontSize = Math.min(
		inner * 0.3,
		( inner * 0.88 * MEASURE_SIZE ) / widthOf( text )
	);
	const split = fontSize < inner * 0.3 && splitInTwo( text );
	if ( split ) {
		const twoLines = Math.min(
			inner * 0.24,
			( inner * 0.88 * MEASURE_SIZE ) / split.widest
		);
		if ( twoLines > fontSize ) {
			lines = split.lines;
			fontSize = twoLines;
		}
	}
	if ( fontSize < MIN_TEXT * ratio ) {
		return;
	}
	context.fillStyle = ink;
	context.font = `${ Math.floor( fontSize ) }px ${ FONT }`;
	const middle = y + inner / ( showNumber ? 2.4 : 2 );
	const lineHeight = fontSize * 1.1;
	lines.forEach( ( line, at ) => {
		context.fillText(
			line,
			x + inner / 2,
			middle + ( at - ( lines.length - 1 ) / 2 ) * lineHeight
		);
	} );

	if ( showNumber ) {
		context.globalAlpha = 0.65;
		context.font = `${ Math.floor(
			inner * 0.11
		) }px system-ui, sans-serif`;
		context.fillText( mains[ index ], x + inner / 2, y + inner * 0.82 );
		context.globalAlpha = 1;
	}
};

const paintBlock = ( index, colour = colourAt( index ) ) => {
	const x = ( index % columns ) * cell;
	const y = Math.floor( index / columns ) * cell - scrolled;
	context.fillStyle = colour;
	context.fillRect( x, y, cell - gap, cell - gap );
	if ( gap ) {
		writeWord( index, x, y, cell, inkOn( colour ) );
	}
};

// Repaint a number's blocks on screen, after it is hovered or selected.
const refresh = ( number ) => {
	for ( const index of visibleBlocksOf( number ) ) {
		paintBlock( index );
	}
};

// Size the canvas to the visible part of the grid, and the sizer to the
// rest of the grid's height.
const layout = () => {
	ratio = window.devicePixelRatio || 1;
	const width = grid.clientWidth;
	const height = grid.clientHeight;
	canvas.width = Math.round( width * ratio );
	canvas.height = Math.round( height * ratio );
	canvas.style.width = width + 'px';
	canvas.style.height = height + 'px';
	columns = Math.max( 1, Math.floor( canvas.width / cell ) );
	gap = cell / ratio >= 12 ? Math.max( 1, Math.round( ratio ) ) : 0;
	const rows = Math.ceil( tokens.length / columns );
	sizer.style.height = Math.max( 0, ( rows * cell ) / ratio - height ) + 'px';
};

const draw = () => {
	scrolled = Math.round( grid.scrollTop * ratio );
	const probe = getComputedStyle( unlitProbe );
	unlit = probe.backgroundColor;
	unlitInk = probe.color;
	context.clearRect( 0, 0, canvas.width, canvas.height );
	context.textAlign = 'center';
	context.textBaseline = 'middle';

	const [ first, last ] = visible();
	if ( gap ) {
		// Few enough blocks on screen to paint each with its word.
		for ( let index = first; index < last; index++ ) {
			paintBlock( index );
		}
		return;
	}

	// Unlit blocks a row at a time; the last row only part way.
	context.fillStyle = unlit;
	for ( let start = first; start < last; start += columns ) {
		context.fillRect(
			0,
			( start / columns ) * cell - scrolled,
			Math.min( columns, last - start ) * cell,
			cell
		);
	}
	for ( const number of pinned ) {
		refresh( number );
	}
	if ( lit ) {
		refresh( lit );
	}
};

let frame;
const drawSoon = () => {
	if ( ! frame ) {
		frame = requestAnimationFrame( () => {
			frame = null;
			draw();
		} );
	}
};

const light = ( number ) => {
	if ( number === lit ) {
		return;
	}
	const previous = lit;
	lit = number;
	if ( previous ) {
		refresh( previous );
	}
	if ( number ) {
		refresh( number );
	}
};

// Keep the selection, version and zoom in the address, as
// `?strongs=H430+H3068&version=KJV&zoom=4` (the same parameter as the word
// tree for the selection), so they survive a reload or can be shared.
const updateAddress = () => {
	const url = new URL( window.location );
	if ( pinned.size ) {
		url.searchParams.set( 'strongs', [ ...pinned ].join( ' ' ) );
	} else {
		url.searchParams.delete( 'strongs' );
	}
	if ( version !== DEFAULT_VERSION ) {
		url.searchParams.set( 'version', version );
	} else {
		url.searchParams.delete( 'version' );
	}
	if ( cell !== DEFAULT_CELL ) {
		url.searchParams.set(
			'zoom',
			String( +( cell / DEFAULT_CELL ).toFixed( 2 ) )
		);
	} else {
		url.searchParams.delete( 'zoom' );
	}
	window.history.replaceState( null, '', url );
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
	updateAddress();
};

// A selected number stays lit in its own colour.
const pin = ( number ) => {
	if ( pinned.has( number ) ) {
		return;
	}
	pinned.add( number );
	refresh( number );
	renderPills();
};

const unpin = ( number ) => {
	// Its pill, which the mouse is on, is about to go.
	if ( lit === number ) {
		light();
	}
	pinned.delete( number );
	refresh( number );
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

// The block at a point on the canvas, in CSS pixels, or -1 past the last word.
const blockAtPoint = ( x, y ) => {
	const column = Math.floor( ( x * ratio ) / cell );
	const row = Math.floor( ( y * ratio + scrolled ) / cell );
	const index = row * columns + column;
	return column < columns && index < tokens.length ? index : -1;
};

const blockAt = ( event ) => blockAtPoint( event.offsetX, event.offsetY );

const showTooltip = ( index, event ) => {
	const { book, chapter, verse } = verseAt( index );
	const word = words?.[ index ];
	tooltip.textContent = `${ word ? word + ' · ' : '' }${ book } ${
		chapter + 1
	}:${ verse + 1 }\n${
		mains[ index ] ? describe( mains[ index ] ) : 'No Strong’s number'
	}`;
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
	light( mains[ index ] || undefined );
	showTooltip( index, event );
} );
canvas.addEventListener( 'mouseleave', hideHover );

// Clicking a block selects its word's Strong's number.
canvas.addEventListener( 'click', ( event ) => {
	const index = blockAt( event );
	if ( index >= 0 && mains[ index ] ) {
		pin( mains[ index ] );
	}
} );

grid.addEventListener( 'scroll', () => {
	tooltip.hidden = true;
	drawSoon();
} );

// The zoom slider runs evenly from the smallest blocks to the biggest.
const SPAN = Math.log( MAX_CELL / MIN_CELL );
const sliderFor = ( size ) =>
	Math.round( ( Math.log( size / MIN_CELL ) / SPAN ) * zoomRange.max );
const sizeForSlider = ( value ) =>
	MIN_CELL * Math.exp( ( value / zoomRange.max ) * SPAN );

// Zoom, keeping the word at a point (by default the middle of the grid)
// where it is.
const zoomTo = (
	next,
	x = grid.clientWidth / 2,
	y = grid.clientHeight / 2
) => {
	scale = Math.min( MAX_CELL, Math.max( MIN_CELL, next ) );
	const size = Math.round( scale );
	if ( size === cell || ! tokens.length ) {
		cell = size;
		return;
	}
	// The word there, and how far down its row the point is.
	const index = Math.max(
		0,
		Math.min(
			tokens.length - 1,
			Math.floor( ( y * ratio + scrolled ) / cell ) * columns +
				Math.min( columns - 1, Math.floor( ( x * ratio ) / cell ) )
		)
	);
	const within = ( ( y * ratio + scrolled ) % cell ) / cell;

	cell = size;
	layout();
	const row = Math.floor( index / columns ) + within;
	grid.scrollTop = ( row * cell - y * ratio ) / ratio;
	draw();
	zoomRange.value = sliderFor( cell );
	tooltip.hidden = true;
	updateAddress();
};

// Pinch on a trackpad, or ctrl/⌘ and the scroll wheel, zooms at the mouse.
grid.addEventListener(
	'wheel',
	( event ) => {
		if ( ! event.ctrlKey && ! event.metaKey ) {
			return;
		}
		event.preventDefault();
		const box = grid.getBoundingClientRect();
		zoomTo(
			scale * Math.exp( -event.deltaY * 0.01 ),
			event.clientX - box.left,
			event.clientY - box.top
		);
	},
	{ passive: false }
);

document.getElementById( 'zoom-in' ).addEventListener( 'click', () => {
	zoomTo( scale * ZOOM_STEP );
} );
document.getElementById( 'zoom-out' ).addEventListener( 'click', () => {
	zoomTo( scale / ZOOM_STEP );
} );
zoomRange.addEventListener( 'input', () => {
	zoomTo( sizeForSlider( zoomRange.value ) );
} );

// + and − zoom, 0 goes back to the whole-Bible view.
document.addEventListener( 'keydown', ( event ) => {
	if (
		event.ctrlKey ||
		event.metaKey ||
		event.altKey ||
		event.target.closest?.( 'input, textarea' )
	) {
		return;
	}
	if ( event.key === '+' || event.key === '=' ) {
		zoomTo( scale * ZOOM_STEP );
	} else if ( event.key === '-' || event.key === '_' ) {
		zoomTo( scale / ZOOM_STEP );
	} else if ( event.key === '0' ) {
		zoomTo( DEFAULT_CELL );
	}
} );

// Fill the grid from a version's books, a word at a time: readWord gives a
// word's Strong's numbers and, when the version has it, its text.
const build = ( books, readWord ) => {
	tokens.length = 0;
	mains.length = 0;
	verses.length = 0;
	counts.clear();
	blocksOf.clear();
	const texts = [];

	// Versions keep their books in any order, so walk them Genesis to
	// Revelation. The first 39 are the Old Testament, for numbers written
	// without their H.
	bible.Data.allBooks.forEach( ( book, at ) => {
		const testament = at < 39 ? 'H' : 'G';
		( books[ book ] ?? [] ).forEach( ( chapterVerses, chapter ) => {
			( chapterVerses ?? [] ).forEach( ( verseWords, verse ) => {
				verses.push( { book, chapter, verse, start: tokens.length } );
				for ( const word of verseWords ?? [] ) {
					const index = tokens.length;
					const { parts, text } = readWord( word, testament );
					tokens.push( parts );
					mains.push( mainNumber( parts ) );
					texts.push( text );
					for ( const part of new Set( parts ) ) {
						counts.set( part, ( counts.get( part ) ?? 0 ) + 1 );
						if ( ! blocksOf.has( part ) ) {
							blocksOf.set( part, [] );
						}
						blocksOf.get( part ).push( index );
					}
				}
			} );
		} );
	} );
	words = texts.some( Boolean ) ? texts : undefined;
};

// The original's words have their prefixes split off with `/`, which reads
// better joined on.
const originalWord = ( [ text, tags ] ) => ( {
	parts: tags ? tags.split( '/' ) : [],
	text: text?.replaceAll( '/', '' ),
} );

const translationWord = ( [ text, tags ], testament ) => ( {
	parts: parseTags( tags, testament ),
	text: stripTags( text )?.trim(),
} );

const fetchJson = ( url ) =>
	fetch( url ).then( ( response ) => {
		if ( ! response.ok ) {
			throw new Error( `${ url }: ${ response.status }` );
		}
		return response.json();
	} );

// Show a version, keeping the verse at the top of the grid where it is.
// onBuilt runs once its words are in, before the first draw.
const showVersion = async ( next, onBuilt ) => {
	const load = ++loads;
	versionSelect.value = next;
	document.body.classList.add( 'is-loading' );

	// The original starts from lemmas.json, a quarter of the size of the
	// full text, which follows for the words themselves.
	let books;
	try {
		books =
			next === DEFAULT_VERSION
				? await fetchJson( '../data/lemmas.json' )
				: await fetchJson( `../bibles/${ next }.json` );
	} catch ( error ) {
		if ( load === loads ) {
			document.body.classList.remove( 'is-loading' );
			versionSelect.value = version;
		}
		console.error( error );
		return;
	}
	if ( load !== loads ) {
		return;
	}

	const top = tokens.length ? verseAt( visible()[ 0 ] ) : null;
	version = next;
	if ( next === DEFAULT_VERSION ) {
		build( books, ( token ) => ( { parts: token.split( '/' ) } ) );
	} else {
		build( books.books ?? books, translationWord );
	}
	onBuilt?.();
	document.body.classList.remove( 'is-loading' );

	layout();
	if ( top ) {
		const same = verses.find(
			( { book, chapter, verse } ) =>
				book === top.book &&
				chapter === top.chapter &&
				verse === top.verse
		);
		grid.scrollTop = same
			? ( Math.floor( same.start / columns ) * cell ) / ratio
			: 0;
	}
	draw();
	renderPills();

	if ( next === DEFAULT_VERSION ) {
		// original.json lines up word for word with lemmas.json. Until it
		// arrives, big blocks show their Strong's numbers and the tooltip
		// just the reference.
		const original = ( await fetchJson( '../bibles/original.json' ) ).books;
		if ( load !== loads ) {
			return;
		}
		words = new Array( tokens.length );
		verses.forEach( ( { book, chapter, verse, start }, at ) => {
			const end = verses[ at + 1 ]?.start ?? tokens.length;
			const source = original?.[ book ]?.[ chapter ]?.[ verse ] ?? [];
			for ( let index = start; index < end; index++ ) {
				words[ index ] = source[ index - start ]
					? originalWord( source[ index - start ] ).text
					: undefined;
			}
		} );
		draw();
	}
};

// The versions with Strong's numbers, by language, as in the main app.
const fillVersions = () => {
	for ( const [ tongue, versions ] of Object.entries( versionsByTongue ) ) {
		const tagged = versions.filter( ( each ) => VERSIONS.includes( each ) );
		if ( ! tagged.length ) {
			continue;
		}
		const group = document.createElement( 'optgroup' );
		group.label = bible.Data.tongues[ tongue ] ?? tongue;
		for ( const each of tagged ) {
			const { code, name } = bible.Data.supportedVersions[ each ];
			const option = document.createElement( 'option' );
			option.value = each;
			option.textContent = `${ code } · ${ name }`;
			group.append( option );
		}
		versionSelect.append( group );
	}
};

versionSelect.addEventListener( 'change', () => {
	hideHover();
	showVersion( versionSelect.value );
} );

// Load the version's words, then the dictionary, each adding to the page as
// it arrives.
const load = async () => {
	const params = new URLSearchParams( window.location.search );
	const zoom = parseFloat( params.get( 'zoom' ) );
	if ( zoom > 0 ) {
		scale = Math.min( MAX_CELL, Math.max( MIN_CELL, DEFAULT_CELL * zoom ) );
		cell = Math.round( scale );
	}
	zoomRange.value = sliderFor( cell );
	fillVersions();

	// Redraw when the space or the theme changes.
	new ResizeObserver( () => {
		layout();
		draw();
	} ).observe( grid );
	window
		.matchMedia( '(prefers-color-scheme: dark)' )
		.addEventListener( 'change', draw );

	const dictionaryLoaded = fetchJson( '../data/strongsDictionary.json' ).then(
		( loaded ) => {
			dictionary = loaded;
			renderPills();
		}
	);

	const requested = params.get( 'version' );
	await showVersion(
		VERSIONS.includes( requested ) ? requested : DEFAULT_VERSION,
		() => {
			// Start with the numbers in the address selected, e.g. from the
			// main app.
			for ( const number of params.get( 'strongs' )?.split( /[\s,]+/ ) ??
				[] ) {
				// Upper-case only the first letter, so a Hebrew prefix like
				// `Hc` stays.
				const normalised =
					number.charAt( 0 ).toUpperCase() + number.slice( 1 );
				if ( blocksOf.has( normalised ) ) {
					pinned.add( normalised );
				}
			}
		}
	);
	await dictionaryLoaded;
};

load();
