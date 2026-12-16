// External
import memoize from 'lodash/memoize.js';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';
import tinycolor from 'tinycolor2';

// Internal
import activateOnKey from '../lib/activate-on-key.js';
import {
	readIs3d,
	readOpened,
	VERSES_STEP,
	writeOpened,
} from '../lib/map-address.js';
import { layoutMap, startLiveLayout } from '../lib/map-layout.js';
import { indexWords, searchMap } from '../lib/map-search.js';
import { getReferenceText } from '../lib/reference.js';
import stripPointing from '../lib/strip-pointing.js';
import { getVerseMap, getWordVerses } from '../lib/verse-map.js';
import { getVerseEnglish, shortenWordings } from '../lib/verse-english.js';
import { getStrongsColor } from '../components/strongs-color.js';
import RemoveSvg from '../components/svg/remove';
import AddBox from './add-box';
import Map3d from './map-3d';
import { useMapMotion } from './use-map-motion.js';
import { useNodeDrag } from './use-node-drag.js';
import styles from './styles.module.scss';

// The least room between neighbouring words along the ring.
const WORD_GAP = 90;
// About the width of a letter in a label, to make room for long words.
const LETTER_WIDTH = 10;
const ENGLISH_LETTER_WIDTH = 7.5;
// What the line of English adds to a label.
const ENGLISH_HEIGHT = 18;
// The button under a word's label for more of its verses.
const MORE_WIDTH = 136;
const MORE_HEIGHT = 22;
// What it adds to a label, with the gap above it.
const MORE_ROOM = MORE_HEIGHT + 6;
const LABEL_GAP = 10;
// Far enough out for the words to be clear of the verse at the centre.
const MIN_RADIUS = 170;
// Room around the edge of the map.
const MARGIN = 40;
const NODE_RADIUS = 10;
// The least a drawing is shrunk before it scrolls, so that it can be read.
const MIN_SCALE = 0.65;

const VERSE_LETTER_WIDTH = 7.5;
const VERSE_RADIUS = 6;

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ path }` );
	}
	return response.json();
};

const getLabelWidth = ( { forms, english = '' } ) =>
	Math.max(
		forms[ 0 ].length * LETTER_WIDTH,
		english.length * ENGLISH_LETTER_WIDTH
	);

// A verse on its own, with its words in a ring around it, clockwise from the top.
const layoutRing = ( [ verse, ...words ] ) => {
	const gaps = words.map( ( word, index ) => {
		const next = words[ ( index + 1 ) % words.length ];
		return (
			( getRoom( word ).width + getRoom( next ).width ) / 2 + LABEL_GAP
		);
	} );
	const radius = Math.max(
		MIN_RADIUS,
		( words.length * Math.max( WORD_GAP, ...gaps ) ) / ( 2 * Math.PI )
	);
	const placed = words.map( ( word, index ) => {
		const angle = ( index / words.length ) * 2 * Math.PI - Math.PI / 2;
		const y = radius * Math.sin( angle );
		return { ...word, x: radius * Math.cos( angle ), y, isAbove: y <= 0 };
	} );
	return [ { ...verse, x: 0, y: 0, isAbove: false }, ...placed ];
};

// The room a node and its label take up, around where the node is.
const getRoom = ( { type, label, forms, english, left, isAbove } ) => {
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

// The English for a word: what it's translated as in the open verses, or what it
// usually is if they don't say.
const getWordEnglish = ( strongs, translations, usualEnglish ) => {
	const wordings = [
		...new Set(
			translations.flatMap( ( words ) => words[ strongs ] || [] )
		),
	];
	if ( ! wordings.length ) {
		return { english: usualEnglish[ strongs ], isUsual: true };
	}
	return { english: shortenWordings( wordings ), wordings, isUsual: false };
};

// The map's nodes and lines, with what to show for each.
const getContents = ( {
	opened,
	getVerse,
	getVerses,
	getEnglish,
	usualEnglish,
} ) => {
	const map = getVerseMap( { opened, getVerse, getVerses } );
	// What words are translated as in the open verses.
	const translations = map.nodes
		.filter( ( { reference, isOpen } ) => reference && isOpen )
		.map( ( { reference } ) => getEnglish( reference ) );
	const nodes = map.nodes.map( ( node ) => {
		if ( ! node.reference ) {
			return {
				...node,
				type: 'word',
				...getWordEnglish( node.strongs, translations, usualEnglish ),
			};
		}
		return {
			...node,
			type: 'verse',
			label: getReferenceText( node.reference ),
		};
	} );
	const edges = map.edges.map( ( { word, verse, count } ) => ( {
		id: `${ verse } ${ word }`,
		ends: [ verse, word ],
		word,
		count,
	} ) );
	map.nodes.forEach( ( { id, strongs, reference, isOpen } ) => {
		if ( ! isOpen ) {
			return;
		}
		let extra = null;
		if ( reference ) {
			if ( ! getVerse( reference )?.length ) {
				extra = {
					id: `${ id } note`,
					type: 'note',
					label: 'Not in this Hebrew and Greek text',
				};
			}
		} else if ( strongs && getVerses( id ).length === 1 ) {
			extra = {
				id: `${ id } note`,
				type: 'note',
				label: 'Only in this verse',
			};
		}
		if ( extra ) {
			nodes.push( extra );
			edges.push( {
				id: extra.id,
				ends: [ id, extra.id ],
				word: id,
			} );
		}
	} );
	return { nodes, edges };
};

// The nodes and lines as layoutMap takes them. GetFlags gives a node's isSettled
// and isFixed.
const getLayoutParts = ( nodes, edges, getFlags ) => ( {
	nodes: nodes.map( ( node ) => ( {
		id: node.id,
		x: node.x,
		y: node.y,
		...getRoom( node ),
		...getFlags( node ),
	} ) ),
	edges: edges.map( ( { ends } ) => ends ),
} );

// Lay out nodes that have places already. Options are layoutMap's others.
const arrange = ( nodes, edges, getFlags, options ) => {
	const arranged = layoutMap( {
		...getLayoutParts( nodes, edges, getFlags ),
		...options,
	} );
	return nodes.map( ( node ) => ( { ...node, ...arranged.get( node.id ) } ) );
};

// Somewhere clear of the map for a node to join it, on the side of whatever it's
// joined to.
const getPlaceBeside = ( id, edges, places ) => {
	if ( ! places.size ) {
		return { x: 0, y: 0, isAbove: false };
	}
	const getMiddle = ( nodes ) => ( {
		x: nodes.reduce( ( sum, { x } ) => sum + x, 0 ) / nodes.length,
		y: nodes.reduce( ( sum, { y } ) => sum + y, 0 ) / nodes.length,
	} );
	const all = [ ...places.values() ];
	const joined = edges
		.filter( ( { ends } ) => ends.includes( id ) )
		.map( ( { ends } ) => places.get( ends.find( ( end ) => end !== id ) ) )
		.filter( Boolean );
	const middle = getMiddle( all );
	const side = joined.length ? getMiddle( joined ) : middle;
	const angle = Math.atan2( side.y - middle.y, side.x - middle.x );
	const distance =
		MIN_RADIUS +
		Math.max(
			...all.map( ( { x, y } ) =>
				Math.hypot( x - middle.x, y - middle.y )
			)
		);
	return {
		x: middle.x + distance * Math.cos( angle ),
		y: middle.y + distance * Math.sin( angle ),
		isAbove: false,
	};
};

/**
 * Find a place for everything on the map.
 *
 * @param {Object}  contents The nodes and edges from getContents.
 * @param {Array}   previous The nodes that were on the map before, which stay
 *                           about where they are.
 * @param {string}  from     The id of the node that was opened or closed, which
 *                           new ones spread out from. It can be new itself.
 * @param {boolean=} isRough Whether there's more to add.
 * @return {Array} The nodes, with { x, y, isAbove, isPlaced }, where isAbove is
 *                 whether the label goes above the node, and isPlaced is
 *                 whether it's the last one dragged, and so stays there.
 */
const placeNodes = ( { nodes, edges }, previous, from, isRough = false ) => {
	const places = new Map( previous.map( ( node ) => [ node.id, node ] ) );
	if ( ! places.has( from ) && nodes.some( ( { id } ) => id === from ) ) {
		places.set( from, {
			...getPlaceBeside( from, edges, places ),
			isNew: true,
		} );
	}
	const added = nodes.filter( ( { id } ) => ! places.has( id ) );
	const keepPlaces = ( getPlace ) =>
		nodes.map( ( node ) => {
			const place = getPlace( node );
			const { x, y, isAbove, isPlaced, forms } = place;
			// The verse a word's English came from might have closed.
			const { english, wordings, isUsual } =
				node.isUsual && place.english ? place : node;
			return {
				...node,
				x,
				y,
				isAbove,
				isPlaced,
				// So that a word's label doesn't change when a verse closes.
				forms: forms || node.forms,
				english,
				wordings,
				isUsual,
			};
		} );
	if ( ! added.length && ! places.get( from )?.isNew ) {
		return keepPlaces( ( { id } ) => places.get( id ) );
	}

	// Away from the middle of the map, in a wider arc the more there are.
	const centre = places.get( from );
	const getMean = ( axis ) =>
		previous.reduce( ( sum, node ) => sum + node[ axis ], 0 ) /
		// A new map has nothing on it yet.
		( previous.length || 1 );
	const outwards = Math.atan2(
		centre.y - getMean( 'y' ),
		centre.x - getMean( 'x' )
	);
	const arc = Math.min( 1.5 * Math.PI, added.length * 0.25 );
	// So that they're in order left to right, or down the page.
	const direction = Math.sin( outwards ) > Math.cos( outwards ) ? -1 : 1;
	added.forEach( ( { id }, index ) => {
		const angle =
			outwards +
			direction * ( ( index + 0.5 ) / added.length - 0.5 ) * arc;
		const distance = 120 + 8 * added.length * ( index % 2 ? 0.6 : 0.3 );
		places.set( id, {
			x: centre.x + distance * Math.cos( angle ),
			y: centre.y + distance * Math.sin( angle ),
			isAbove: Math.sin( angle ) < 0,
			isNew: true,
		} );
	} );
	const placed = keepPlaces( ( { id } ) => places.get( id ) );
	// So that the map as a whole stays put.
	const anchor = nodes.find(
		( { id, isOpen } ) => isOpen && id !== from
	)?.id;
	return arrange(
		placed,
		edges,
		( { id, isPlaced } ) => ( {
			isSettled: ! places.get( id ).isNew && id !== from,
			isFixed: isPlaced || id === anchor,
		} ),
		{ isRough }
	);
};

const isWord = ( id ) => /^[HG]\d+$/.test( id );

// The map for what's open, from nothing. It's put together in the order things
// were opened, so that it's much like it was.
const buildMap = ( opened, source ) => {
	const open = ( count ) =>
		getContents( { opened: opened.slice( 0, count ), ...source } );
	if ( ! opened.length ) {
		return { opened, nodes: [], edges: [] };
	}
	let contents = open( 1 );
	let nodes = isWord( opened[ 0 ].id )
		? placeNodes( contents, [], opened[ 0 ].id, opened.length > 1 )
		: layoutRing( contents.nodes );
	opened.slice( 1 ).forEach( ( { id }, index ) => {
		const count = index + 2;
		contents = open( count );
		nodes = placeNodes( contents, nodes, id, count < opened.length );
	} );
	return { opened, nodes, edges: contents.edges };
};

/**
 * Change a map to have something else open.
 *
 * @param {Array}  opened What's to be open, as getVerseMap takes it.
 * @param {Object} map    The map before: { opened, nodes, edges }.
 * @param {Object} source How to look up words and verses, as getContents takes.
 * @return {Object} { opened, nodes, edges, from }, where from is the id of the
 *                  node that was opened or closed.
 */
const changeMap = ( opened, map, source ) => {
	const getNew = ( items, others ) =>
		items.filter(
			( { id, limit } ) =>
				! others.some(
					( other ) => other.id === id && other.limit === limit
				)
		);
	const added = getNew( opened, map.opened );
	const from = ( added[ 0 ] || getNew( map.opened, opened )[ 0 ] )?.id;
	const isPlain =
		opened.length === 1 &&
		! isWord( opened[ 0 ].id ) &&
		! map.nodes.some( ( { isPlaced } ) => isPlaced );
	if (
		isPlain ||
		! map.nodes.length ||
		! opened.length ||
		added.length > 1
	) {
		return { ...buildMap( opened, source ), from };
	}
	const contents = getContents( { opened, ...source } );
	return {
		opened,
		nodes: from ? placeNodes( contents, map.nodes, from ) : map.nodes,
		edges: contents.edges,
		from,
	};
};

// The area to draw.
const getBounds = ( nodes ) => {
	const boxes = nodes.map( ( node ) => ( {
		...getRoom( node ),
		x: node.x,
		y: node.y,
	} ) );
	const left = Math.min( ...boxes.map( ( { x, width } ) => x - width / 2 ) );
	const right = Math.max( ...boxes.map( ( { x, width } ) => x + width / 2 ) );
	const top = Math.min( ...boxes.map( ( box ) => box.y + box.top ) );
	const bottom = Math.max( ...boxes.map( ( box ) => box.y + box.bottom ) );
	return {
		left: left - MARGIN,
		top: top - MARGIN,
		width: right - left + 2 * MARGIN,
		height: bottom - top + 2 * MARGIN,
	};
};

const wordColor = ( strongs ) =>
	getStrongsColor( strongs ? strongs.substring( 1 ) : '' );

const WordDrawing = ( { node, entry } ) => {
	const { strongs, forms, english, wordings, isUsual, left, isAbove } = node;
	const above =
		NODE_RADIUS +
		24 +
		( english ? ENGLISH_HEIGHT : 0 ) +
		( left ? MORE_ROOM : 0 );
	return (
		<>
			<title>
				{ [
					forms.join( ', ' ),
					wordings?.join( ', ' ),
					entry?.lemma,
					entry?.translit || entry?.xlit,
					entry?.kjv_def,
				]
					.filter( Boolean )
					.join( ' | ' ) }
			</title>
			<circle r={ NODE_RADIUS } fill={ wordColor( strongs ) } />
			<text
				className={ styles.label }
				y={ isAbove ? -above : NODE_RADIUS + 20 }
				textAnchor="middle"
			>
				<tspan className={ styles.form } x={ 0 }>
					{ stripPointing( forms[ 0 ] ) }
				</tspan>
				{ english && (
					<tspan
						className={
							isUsual ? styles.usualEnglish : styles.english
						}
						x={ 0 }
						dy={ ENGLISH_HEIGHT }
					>
						{ english }
					</tspan>
				) }
				<tspan className={ styles.number } x={ 0 } dy="1.4em">
					{ strongs }
				</tspan>
			</text>
		</>
	);
};

WordDrawing.propTypes = {
	node: PropTypes.shape( {
		strongs: PropTypes.string,
		forms: PropTypes.arrayOf( PropTypes.string ).isRequired,
		english: PropTypes.string,
		// Everything it's translated as in the open verses.
		wordings: PropTypes.arrayOf( PropTypes.string ),
		// Whether the English is what it usually is, not from a verse.
		isUsual: PropTypes.bool,
		left: PropTypes.number,
		isAbove: PropTypes.bool.isRequired,
	} ).isRequired,
	// The word in Strong's dictionary.
	entry: PropTypes.shape( {
		lemma: PropTypes.string,
		translit: PropTypes.string,
		xlit: PropTypes.string,
		kjv_def: PropTypes.string,
	} ),
};

// The button for more of a word's verses, under its label.
const MoreButton = ( { node, onClick } ) => {
	const { forms, english, left, isAbove } = node;
	const top = isAbove
		? -NODE_RADIUS - MORE_HEIGHT - 4
		: NODE_RADIUS + 44 + ( english ? ENGLISH_HEIGHT : 0 );
	const text = `Show more (${ left.toLocaleString() } left)`;
	return (
		<g
			className={ styles.more }
			role="button"
			tabIndex={ 0 }
			aria-label={ `${ stripPointing( forms[ 0 ] ) }: ${ text }` }
			transform={ `translate(0,${ top })` }
			onClick={ onClick }
			onKeyDown={ activateOnKey( onClick ) }
		>
			<rect
				x={ -MORE_WIDTH / 2 }
				width={ MORE_WIDTH }
				height={ MORE_HEIGHT }
				rx={ MORE_HEIGHT / 2 }
			/>
			<text
				y={ MORE_HEIGHT / 2 }
				textAnchor="middle"
				dominantBaseline="central"
			>
				{ text }
			</text>
		</g>
	);
};

MoreButton.propTypes = {
	node: PropTypes.shape( {
		forms: PropTypes.arrayOf( PropTypes.string ).isRequired,
		english: PropTypes.string,
		// How many of its verses aren't shown.
		left: PropTypes.number.isRequired,
		isAbove: PropTypes.bool.isRequired,
	} ).isRequired,
	onClick: PropTypes.func.isRequired,
};

// A word, a verse, or a note that there's nothing more to show.
const MapNode = ( { node, entry, nodeRef, onClick, onMore } ) => {
	const { type, label, strongs, isOpen, left, isAbove, x, y } = node;
	const transform = `translate(${ x },${ y })`;
	const drawing =
		type === 'word' ? (
			<WordDrawing node={ node } entry={ entry } />
		) : (
			<>
				<circle className={ styles.verseNode } r={ VERSE_RADIUS } />
				<text
					className={ styles.verseLabel }
					y={ isAbove ? -VERSE_RADIUS - 6 : VERSE_RADIUS + 15 }
					textAnchor="middle"
				>
					{ label }
				</text>
			</>
		);
	// There's no number to look up the verses of some words by.
	if ( type === 'note' || ( type === 'word' && ! strongs ) ) {
		return (
			<g data-node={ node.id } transform={ transform }>
				{ drawing }
			</g>
		);
	}
	return (
		<g ref={ nodeRef } data-node={ node.id } transform={ transform }>
			<g
				className={ styles.node }
				role="button"
				tabIndex={ 0 }
				aria-expanded={ isOpen }
				onClick={ onClick }
				onKeyDown={ activateOnKey( onClick ) }
			>
				{ drawing }
			</g>
			{ left > 0 && <MoreButton node={ node } onClick={ onMore } /> }
		</g>
	);
};

MapNode.propTypes = {
	node: PropTypes.shape( {
		id: PropTypes.string.isRequired,
		type: PropTypes.oneOf( [ 'word', 'verse', 'note' ] ).isRequired,
		label: PropTypes.string,
		strongs: PropTypes.string,
		isOpen: PropTypes.bool,
		left: PropTypes.number,
		isAbove: PropTypes.bool.isRequired,
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
	} ).isRequired,
	entry: PropTypes.object,
	nodeRef: PropTypes.object,
	onClick: PropTypes.func.isRequired,
	onMore: PropTypes.func.isRequired,
};

// What a word or verse is called in the header, and the page's title.
const getName = ( { type, label, strongs, forms, english } ) =>
	type === 'word'
		? [ stripPointing( forms[ 0 ] ), english, strongs ]
				.filter( Boolean )
				.join( ' ' )
		: label;

// An open word or verse, in the header.
const Pill = ( { node, onShow, onRemove } ) => {
	const { type, label, strongs } = node;
	const colour = type === 'word' ? wordColor( strongs ) : null;
	return (
		<li
			className={ styles.pill }
			style={
				colour
					? {
							background: colour,
							color: tinycolor( colour ).isDark()
								? '#fff'
								: '#000',
					  }
					: undefined
			}
		>
			<button type="button" onClick={ onShow }>
				{ getName( node ) }
			</button>
			<button
				type="button"
				className={ styles.removePill }
				title={ `Remove ${ strongs || label }` }
				aria-label={ `Remove ${ strongs || label }` }
				onClick={ ( event ) => {
					// Keep the focus in the list, to remove several in a row.
					const pill = event.currentTarget.closest( 'li' );
					const next =
						pill.nextElementSibling || pill.previousElementSibling;
					next?.querySelector( 'button:last-child' ).focus();
					onRemove();
				} }
			>
				<RemoveSvg />
			</button>
		</li>
	);
};

Pill.propTypes = {
	node: PropTypes.shape( {
		type: PropTypes.oneOf( [ 'word', 'verse' ] ).isRequired,
		label: PropTypes.string,
		strongs: PropTypes.string,
		forms: PropTypes.arrayOf( PropTypes.string ),
		english: PropTypes.string,
	} ).isRequired,
	onShow: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};

export default function VerseMap() {
	// What the address said was open when the page loaded, or before there was a
	// map.
	const [ address, setAddress ] = useState( () =>
		readOpened( window.location.search )
	);
	const [ is3d, setIs3d ] = useState( () =>
		readIs3d( window.location.search )
	);
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// The map since it was changed, or null if it hasn't been: { opened, nodes,
	// edges, from, latest }, where opened is as getVerseMap takes it, from is the
	// id of the node that was opened or closed, and latest is the id of the node
	// to scroll to.
	const [ view, setView ] = useState( null );
	const latestRef = useRef( null );
	const svgRef = useRef( null );
	const leaversRef = useRef( null );

	useEffect( () => {
		Promise.all( [
			fetchJson( 'bibles/original' ),
			fetchJson( 'data/strongsDictionary' ),
			// As text, because Vite makes JSON twice the size.
			import( '../data/english-words.json?raw' ),
			// The map still works without it.
			fetchJson( 'bibles/KJV' ).catch( () => ( { books: {} } ) ),
		] )
			.then( ( [ original, dictionary, english, kjv ] ) =>
				setData( {
					text: original.books,
					dictionary,
					kjv: kjv.books,
					usualEnglish: JSON.parse( english.default ),
				} )
			)
			.catch( ( err ) => setError( err.message ) );
	}, [] );

	const source = useMemo(
		() =>
			data && {
				usualEnglish: data.usualEnglish,
				getEnglish: ( { book: name, chapter: c, verse: v } ) =>
					getVerseEnglish( data.kjv[ name ]?.[ c - 1 ]?.[ v - 1 ] ),
				getVerse: ( { book: name, chapter: c, verse: v } ) =>
					data.text[ name ]?.[ c - 1 ]?.[ v - 1 ],
				getVerses: memoize( ( strongs ) =>
					getWordVerses( data.text, strongs )
				),
			},
		[ data ]
	);

	// Leave out numbers that aren't used, as there'd be nothing to show.
	const getKnown = ( opened ) =>
		opened.filter(
			( { id } ) => ! isWord( id ) || source.getVerses( id ).length
		);
	const start = useMemo(
		() => source && buildMap( getKnown( address.opened ), source ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ source, address ]
	);
	const current = view || start;
	const isEmpty = ! current?.nodes.length;

	const { beforeChange, drawNodes } = useMapMotion( {
		svgRef,
		leaversRef,
		latestRef,
		map: isEmpty ? null : current,
	} );
	const changeView = ( newView ) => {
		beforeChange();
		setView( newView );
	};

	const dragProps = useNodeDrag( {
		svgRef,
		map: current,
		drawNodes,
		startLayout: ( draggedId, followers ) =>
			startLiveLayout( {
				...getLayoutParts(
					current.nodes,
					current.edges,
					( { id } ) => ( {
						isFixed: id === draggedId,
					} )
				),
				id: draggedId,
				followers,
			} ),
		onDrop: ( places, isSpacedOut ) => {
			const [ draggedId ] = places.keys();
			const moved = current.nodes.map( ( node ) => ( {
				...node,
				...places.get( node.id ),
				// Any that were dragged before can move again.
				isPlaced: node.id === draggedId,
			} ) );
			changeView( {
				...current,
				// The others have already made room, unless there's to be less
				// motion.
				nodes: arrange(
					moved,
					current.edges,
					( { isPlaced } ) => ( { isFixed: isPlaced } ),
					{ isSpacedOut }
				),
				from: null,
				latest: null,
			} );
		},
	} );

	// Each change can be undone with Back.
	const changeOpened = ( opened, latest = null ) => {
		window.history.pushState( null, '', writeOpened( opened, { is3d } ) );
		changeView( { ...changeMap( opened, current, source ), latest } );
	};

	const changeIs3d = ( value ) => {
		if ( value === is3d ) {
			return;
		}
		window.history.pushState(
			null,
			'',
			writeOpened( current.opened, { is3d: value } )
		);
		setIs3d( value );
	};

	useEffect( () => {
		const onPopState = () => {
			const newAddress = readOpened( window.location.search );
			setIs3d( readIs3d( window.location.search ) );
			if ( ! source ) {
				setAddress( newAddress );
				return;
			}
			changeView( {
				...changeMap( getKnown( newAddress.opened ), current, source ),
				latest: null,
			} );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	} );

	const onMore = ( { id } ) =>
		changeOpened(
			current.opened.map( ( item ) =>
				item.id === id
					? { ...item, limit: item.limit + VERSES_STEP }
					: item
			),
			id
		);

	const onClickNode = ( { id, isOpen } ) => {
		const others = current.opened.filter( ( item ) => item.id !== id );
		if ( isOpen ) {
			changeOpened( others );
		} else {
			changeOpened( [ ...others, { id, limit: VERSES_STEP } ], id );
		}
	};

	const openIds = new Set( current?.opened.map( ( { id } ) => id ) );
	const onAdd = ( id ) => {
		if ( openIds.has( id ) ) {
			changeView( { ...current, latest: id } );
		} else {
			changeOpened(
				[ ...current.opened, { id, limit: VERSES_STEP } ],
				id
			);
		}
	};

	// It takes a moment, so not until it's needed.
	const getIndex = useMemo(
		() =>
			memoize( () =>
				indexWords( {
					text: data.text,
					translation: data.kjv,
					dictionary: data.dictionary,
					usualEnglish: data.usualEnglish,
				} )
			),
		[ data ]
	);

	const bounds = isEmpty ? null : getBounds( current.nodes );
	const places = new Map(
		current?.nodes.map( ( node ) => [ node.id, node ] )
	);

	const title = isEmpty
		? 'Verse map'
		: current.opened
				.map( ( { id } ) => getName( places.get( id ) ) )
				.join( ', ' );
	useEffect( () => {
		document.title = `${ title } · sync.bible`;
	}, [ title ] );

	let message = null;
	if ( error ) {
		message = error;
	} else if ( ! data ) {
		message = 'Loading…';
	} else if ( isEmpty ) {
		message =
			! view && ( address.opened.length || address.hasUnknown )
				? "There's no such verse or word. Add one above."
				: 'Nothing is open. Add a verse or word above.';
	}

	const renderNode = ( node, nodeRef = null ) => (
		<MapNode
			key={ node.id }
			node={ node }
			entry={ data.dictionary[ node.strongs ] }
			nodeRef={ nodeRef }
			onClick={ () => onClickNode( node ) }
			onMore={ () => onMore( node ) }
		/>
	);

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<h1 className={ styles.title }>Verse map</h1>
				<AddBox
					isDisabled={ ! data }
					openIds={ openIds }
					onPrepare={ () => getIndex() }
					search={ ( text ) => searchMap( text, getIndex() ) }
					onAdd={ onAdd }
				/>
				{ current?.opened.length > 0 && (
					<ul className={ styles.pills } aria-label="Open">
						{ current.opened.map( ( { id } ) => (
							<Pill
								key={ id }
								node={ places.get( id ) }
								onShow={ () =>
									changeView( { ...current, latest: id } )
								}
								onRemove={ () =>
									onClickNode( places.get( id ) )
								}
							/>
						) ) }
					</ul>
				) }
				<div
					className={ styles.views }
					role="group"
					aria-label="How to show the map"
				>
					{ [ '2D', '3D' ].map( ( name ) => (
						<button
							key={ name }
							type="button"
							aria-pressed={ ( name === '3D' ) === is3d }
							disabled={ ! current }
							onClick={ () => changeIs3d( name === '3D' ) }
						>
							{ name }
						</button>
					) ) }
				</div>
			</header>

			{ message && (
				<p className={ styles.message } role="status">
					{ message }
				</p>
			) }

			{ ! message && is3d && (
				<Map3d
					map={ current }
					getRoom={ getRoom }
					getColour={ ( { word } ) =>
						wordColor( places.get( word ).strongs )
					}
					renderNode={ renderNode }
				/>
			) }

			{ ! message && ! is3d && (
				<div className={ styles.canvas }>
					<svg
						ref={ svgRef }
						{ ...dragProps }
						viewBox={ [
							bounds.left,
							bounds.top,
							bounds.width,
							bounds.height,
						].join( ' ' ) }
						style={ {
							minHeight: bounds.height * MIN_SCALE,
							minWidth: bounds.width * MIN_SCALE,
						} }
					>
						<g
							ref={ leaversRef }
							className={ styles.leavers }
							aria-hidden="true"
						/>
						<g className={ styles.edges }>
							{ current.edges.map(
								( { id: key, ends, word } ) => {
									const [ from, to ] = ends.map( ( id ) =>
										places.get( id )
									);
									return (
										<line
											key={ key }
											data-line={ key }
											x1={ from.x }
											y1={ from.y }
											x2={ to.x }
											y2={ to.y }
											stroke={ wordColor(
												places.get( word ).strongs
											) }
										/>
									);
								}
							) }
						</g>
						{ current.edges
							.filter( ( { count } ) => count > 1 )
							.map( ( { id: key, ends, count } ) => {
								const [ from, to ] = ends.map( ( id ) =>
									places.get( id )
								);
								return (
									<text
										key={ key }
										data-count={ key }
										className={ styles.count }
										x={ ( from.x + to.x ) / 2 }
										y={ ( from.y + to.y ) / 2 }
										textAnchor="middle"
										dominantBaseline="central"
									>
										×{ count }
									</text>
								);
							} ) }
						{ current.nodes.map( ( node ) =>
							renderNode(
								node,
								node.id === current.latest ? latestRef : null
							)
						) }
					</svg>
				</div>
			) }
		</div>
	);
}
