// External
import memoize from 'lodash/memoize.js';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';
import tinycolor from 'tinycolor2';

// Internal
import bible from '../data/bible.js';
import activateOnKey from '../lib/activate-on-key.js';
import { layoutMap } from '../lib/map-layout.js';
import { getReferenceFromString, getReferenceText } from '../lib/reference.js';
import stripPointing from '../lib/strip-pointing.js';
import { getVerseId, getVerseMap, getWordVerses } from '../lib/verse-map.js';
import { getStrongsColor } from '../components/strongs-color.js';
import RemoveSvg from '../components/svg/remove';
import { useMapMotion } from './use-map-motion.js';
import { useNodeDrag } from './use-node-drag.js';
import styles from './styles.module.scss';

const { books, verses } = bible.Data;
const DEFAULT_VERSE = 'Genesis.1.1';

// The least room between neighbouring words along the ring.
const WORD_GAP = 90;
// About the width of a letter in a label, to make room for long words.
const LETTER_WIDTH = 10;
const LABEL_GAP = 10;
// Far enough out for the words to be clear of the verse at the centre.
const MIN_RADIUS = 170;
// Room around the edge of the map.
const MARGIN = 40;
const NODE_RADIUS = 10;
// The least a drawing is shrunk before it scrolls, so that it can be read.
const MIN_SCALE = 0.65;

// How many of a word's verses to show at first, and to add each time.
const VERSES_STEP = 40;
const VERSE_LETTER_WIDTH = 7.5;
const VERSE_RADIUS = 6;

// Chapters with one more verse in the Hebrew and Greek text than in the list
// of verses.
const LONGER_CHAPTERS = { 'III John.1': 15, 'Revelation.12': 18 };

const getVerseCounts = ( book ) =>
	( verses[ books.findIndex( ( [ name ] ) => name === book ) ] || [] ).map(
		( count, index ) =>
			LONGER_CHAPTERS[ `${ book }.${ index + 1 }` ] || count
	);

// The verse in the address, or null if there's no such verse.
const readUrl = () => {
	const text =
		new URLSearchParams( window.location.search ).get( 'verse' ) ||
		DEFAULT_VERSE;
	const reference = getReferenceFromString( text );
	const { book, chapter, verse } = reference;
	const count = getVerseCounts( book )[ chapter - 1 ];
	return verse >= 1 && verse <= count ? reference : null;
};

const writeUrl = ( reference ) =>
	`?${ new URLSearchParams( { verse: getVerseId( reference ) } ) }`;

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ path }` );
	}
	return response.json();
};

const numbersTo = ( count = 0 ) =>
	Array.from( { length: count }, ( _, index ) => index + 1 );

// In a ring around the verse, clockwise from the top.
const layoutRing = ( words ) => {
	const gaps = words.map( ( { forms }, index ) => {
		const next = words[ ( index + 1 ) % words.length ];
		const letters = forms[ 0 ].length + next.forms[ 0 ].length;
		return ( letters / 2 ) * LETTER_WIDTH + LABEL_GAP;
	} );
	const radius = Math.max(
		MIN_RADIUS,
		( words.length * Math.max( WORD_GAP, ...gaps ) ) / ( 2 * Math.PI )
	);
	return words.map( ( word, index ) => {
		const angle = ( index / words.length ) * 2 * Math.PI - Math.PI / 2;
		const y = radius * Math.sin( angle );
		return { ...word, x: radius * Math.cos( angle ), y, isAbove: y <= 0 };
	} );
};

// The room a node and its label take up, around where the node is.
const getRoom = ( { type, label, forms, isAbove } ) => {
	if ( type === 'word' ) {
		return {
			width: Math.max( 60, forms[ 0 ].length * LETTER_WIDTH ),
			top: isAbove ? -52 : -12,
			bottom: isAbove ? 12 : 52,
		};
	}
	return {
		width: label.length * VERSE_LETTER_WIDTH,
		top: isAbove ? -26 : -8,
		bottom: isAbove ? 8 : 26,
	};
};

// The map's nodes and lines, with what to show for each.
const getContents = ( { opened, getVerse, getVerses } ) => {
	const map = getVerseMap( { opened, getVerse, getVerses } );
	const nodes = map.nodes.map( ( node ) => {
		if ( ! node.reference ) {
			return { ...node, type: 'word' };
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
	map.nodes.forEach( ( { id, strongs, isOpen, left } ) => {
		if ( ! strongs || ! isOpen ) {
			return;
		}
		let extra = null;
		if ( left ) {
			extra = {
				id: `${ id } more`,
				type: 'more',
				word: id,
				label: `Show more (${ left.toLocaleString() } left)`,
			};
		} else if ( getVerses( id ).length === 1 ) {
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

/**
 * Find a place for everything on the map.
 *
 * @param {Object}  contents The nodes and edges from getContents.
 * @param {Array=}  previous The nodes that were on the map before, which stay
 *                           about where they are. None for a new map.
 * @param {string=} from     The id of the node that was clicked, which new ones
 *                           spread out from.
 * @return {Array} The nodes, with { x, y, isAbove, isPlaced }, where isAbove is
 *                 whether the label goes above the node, and isPlaced is
 *                 whether it's been dragged there, and so stays there.
 */
const placeNodes = ( { nodes, edges }, previous, from ) => {
	if ( ! previous ) {
		const [ verse, ...words ] = nodes;
		return [
			{ ...verse, x: 0, y: 0, isAbove: false },
			...layoutRing( words ),
		];
	}
	const places = new Map( previous.map( ( node ) => [ node.id, node ] ) );
	const added = nodes.filter( ( { id } ) => ! places.has( id ) );
	const keepPlaces = ( getPlace ) =>
		nodes.map( ( node ) => {
			const { x, y, isAbove, isPlaced, forms } = getPlace( node );
			return {
				...node,
				x,
				y,
				isAbove,
				isPlaced,
				// So that a word's label doesn't change when a verse closes.
				forms: forms || node.forms,
			};
		} );
	if ( ! added.length ) {
		return keepPlaces( ( { id } ) => places.get( id ) );
	}

	// Away from the middle of the map, in a wider arc the more there are.
	const centre = places.get( from );
	const getMean = ( axis ) =>
		previous.reduce( ( sum, node ) => sum + node[ axis ], 0 ) /
		previous.length;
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
	const settled = layoutMap( {
		nodes: placed.map( ( node ) => ( {
			id: node.id,
			x: node.x,
			y: node.y,
			...getRoom( node ),
			isSettled: ! places.get( node.id ).isNew && node.id !== from,
			isFixed: node.isPlaced || node.id === anchor,
		} ) ),
		edges: edges.map( ( { ends } ) => ends ),
	} );
	return placed.map( ( node ) => ( { ...node, ...settled.get( node.id ) } ) );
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
	const { strongs, forms, isAbove } = node;
	return (
		<>
			<title>
				{ [
					forms.join( ', ' ),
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
				y={ isAbove ? -NODE_RADIUS - 24 : NODE_RADIUS + 20 }
				textAnchor="middle"
			>
				<tspan className={ styles.form } x={ 0 }>
					{ stripPointing( forms[ 0 ] ) }
				</tspan>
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

// A word, a verse, the button for more of a word's verses, or a note that it
// has none.
const MapNode = ( { node, entry, nodeRef, onClick } ) => {
	const { type, label, strongs, isOpen, isAbove, x, y } = node;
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
		<g
			ref={ nodeRef }
			data-node={ node.id }
			className={ styles.node }
			role="button"
			tabIndex={ 0 }
			aria-expanded={ type === 'more' ? undefined : isOpen }
			transform={ transform }
			onClick={ onClick }
			onKeyDown={ activateOnKey( onClick ) }
		>
			{ drawing }
		</g>
	);
};

MapNode.propTypes = {
	node: PropTypes.shape( {
		id: PropTypes.string.isRequired,
		type: PropTypes.oneOf( [ 'word', 'verse', 'more', 'note' ] ).isRequired,
		label: PropTypes.string,
		strongs: PropTypes.string,
		isOpen: PropTypes.bool,
		isAbove: PropTypes.bool.isRequired,
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
	} ).isRequired,
	entry: PropTypes.object,
	nodeRef: PropTypes.object,
	onClick: PropTypes.func.isRequired,
};

// An open word or verse, in the header.
const Pill = ( { node, onShow, onRemove } ) => {
	const { type, label, strongs, forms } = node;
	const text =
		type === 'word'
			? `${ stripPointing( forms[ 0 ] ) } ${ strongs }`
			: label;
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
				{ text }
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
	} ).isRequired,
	onShow: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};

export default function VerseMap() {
	const [ reference, setReference ] = useState( readUrl );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// What's been opened since the map was started, or null if nothing has:
	// { opened, nodes, edges, from, latest }, where opened is as getVerseMap
	// takes it, from is the id of the node that was clicked, and latest is the
	// id of the node to scroll to.
	const [ view, setView ] = useState( null );
	// Whether everything has been closed, so that there's no verse.
	const [ isCleared, setIsCleared ] = useState( false );
	const latestRef = useRef( null );
	const svgRef = useRef( null );
	const leaversRef = useRef( null );

	useEffect( () => {
		Promise.all( [
			fetchJson( 'bibles/original' ),
			fetchJson( 'data/strongsDictionary' ),
		] )
			.then( ( [ original, dictionary ] ) =>
				setData( { text: original.books, dictionary } )
			)
			.catch( ( err ) => setError( err.message ) );
	}, [] );

	useEffect( () => {
		const onPopState = () => {
			setReference( readUrl() );
			setView( null );
			setIsCleared( false );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const goTo = ( newReference ) => {
		window.history.pushState( null, '', writeUrl( newReference ) );
		setReference( newReference );
		setView( null );
		setIsCleared( false );
	};

	const { book = '', chapter = '', verse = '' } = reference || {};
	const verseCounts = getVerseCounts( book );
	const title = reference ? getReferenceText( reference ) : '';

	useEffect( () => {
		document.title = `${ title || 'Verse map' } · sync.bible`;
	}, [ title ] );

	const source = useMemo(
		() =>
			data && {
				getVerse: ( { book: name, chapter: c, verse: v } ) =>
					data.text[ name ]?.[ c - 1 ]?.[ v - 1 ],
				getVerses: memoize( ( strongs ) =>
					getWordVerses( data.text, strongs )
				),
			},
		[ data ]
	);

	// The verse on its own, with its words around it.
	const start = useMemo( () => {
		if ( ! source || ! reference ) {
			return null;
		}
		const opened = [ { id: getVerseId( reference ), limit: VERSES_STEP } ];
		const contents = getContents( { opened, ...source } );
		return {
			opened,
			nodes: placeNodes( contents ),
			edges: contents.edges,
			latest: null,
		};
	}, [ source, reference ] );
	const current = view || start;

	const { beforeChange, drawNodes } = useMapMotion( {
		svgRef,
		leaversRef,
		latestRef,
		map: current,
	} );
	const changeView = ( newView ) => {
		beforeChange();
		setView( newView );
	};

	const dragProps = useNodeDrag( {
		svgRef,
		map: current,
		drawNodes,
		onDrop: ( places ) => {
			const [ draggedId ] = places.keys();
			changeView( {
				...current,
				nodes: current.nodes.map( ( node ) => ( {
					...node,
					...places.get( node.id ),
					isPlaced: node.isPlaced || node.id === draggedId,
				} ) ),
				from: null,
				latest: null,
			} );
		},
	} );

	const changeOpened = ( opened, from, latest ) => {
		const contents = getContents( { opened, ...source } );
		changeView( {
			opened,
			nodes: placeNodes( contents, current.nodes, from ),
			edges: contents.edges,
			from,
			latest,
		} );
	};

	const onClickNode = ( { id, type, word, isOpen } ) => {
		if ( type === 'more' ) {
			changeOpened(
				current.opened.map( ( item ) =>
					item.id === word
						? { ...item, limit: item.limit + VERSES_STEP }
						: item
				),
				word,
				word
			);
			return;
		}
		const others = current.opened.filter( ( item ) => item.id !== id );
		if ( ! isOpen ) {
			changeOpened( [ ...others, { id, limit: VERSES_STEP } ], id, id );
		} else if ( ! others.length ) {
			setReference( null );
			setView( null );
			setIsCleared( true );
		} else if (
			others.length === 1 &&
			others[ 0 ].id === getVerseId( reference ) &&
			! current.nodes.some( ( { isPlaced } ) => isPlaced )
		) {
			// Back to how it started.
			changeView( null );
		} else {
			changeOpened( others, id, null );
		}
	};

	const bounds = current && getBounds( current.nodes );
	const places = new Map(
		current?.nodes.map( ( node ) => [ node.id, node ] )
	);

	let message = null;
	if ( error ) {
		message = error;
	} else if ( ! reference ) {
		message = isCleared
			? 'Nothing is open. Choose a verse above.'
			: "There's no such verse. Choose one above.";
	} else if ( ! data ) {
		message = 'Loading…';
	} else if ( start.nodes.length === 1 ) {
		message = `${ title } isn't in this Hebrew and Greek text.`;
	}

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<h1 className={ styles.title }>Verse map</h1>
				<div className={ styles.picker }>
					<select
						aria-label="Book"
						value={ book }
						onChange={ ( event ) =>
							goTo( {
								book: event.target.value,
								chapter: 1,
								verse: 1,
							} )
						}
					>
						{ ! reference && <option value="">Book</option> }
						{ books.map( ( [ name ] ) => (
							<option key={ name }>{ name }</option>
						) ) }
					</select>
					<select
						aria-label="Chapter"
						value={ chapter }
						disabled={ ! reference }
						onChange={ ( event ) =>
							goTo( {
								book,
								chapter: Number( event.target.value ),
								verse: 1,
							} )
						}
					>
						{ numbersTo( verseCounts.length ).map( ( number ) => (
							<option key={ number }>{ number }</option>
						) ) }
					</select>
					<select
						aria-label="Verse"
						value={ verse }
						disabled={ ! reference }
						onChange={ ( event ) =>
							goTo( {
								book,
								chapter,
								verse: Number( event.target.value ),
							} )
						}
					>
						{ numbersTo( verseCounts[ chapter - 1 ] ).map(
							( number ) => (
								<option key={ number }>{ number }</option>
							)
						) }
					</select>
				</div>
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
			</header>

			{ message && (
				<p className={ styles.message } role="status">
					{ message }
				</p>
			) }

			{ ! message && (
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
						{ current.nodes.map( ( node ) => (
							<MapNode
								key={ node.id }
								node={ node }
								entry={ data.dictionary[ node.strongs ] }
								nodeRef={
									node.id === current.latest
										? latestRef
										: null
								}
								onClick={ () => onClickNode( node ) }
							/>
						) ) }
					</svg>
				</div>
			) }
		</div>
	);
}
