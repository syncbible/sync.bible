// External
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import bible from '../data/bible.js';
import activateOnKey from '../lib/activate-on-key.js';
import { getReferenceFromString, getReferenceText } from '../lib/reference.js';
import stripPointing from '../lib/strip-pointing.js';
import {
	getFanSectors,
	getVerseNodes,
	getWordVerses,
} from '../lib/verse-map.js';
import { getStrongsColor } from '../components/strongs-color.js';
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
// Room outside the ring for the labels.
const MARGIN = 100;
const NODE_RADIUS = 10;
// The least a drawing is shrunk before it scrolls, so that it can be read.
const MIN_SCALE = 0.65;

// How many of a word's verses to show at first, and to add each time.
const VERSES_STEP = 40;
// From the ring to the first row of verses, clear of the words' labels.
const FAN_GAP = 120;
const MAX_FAN_ANGLE = ( 2 * Math.PI ) / 3;
// Verses stay this far out from the word, clear of its neighbours' labels.
const FAN_CLEARANCE = 60;
const FAN_SPACING = 26;
const FAN_LETTER_WIDTH = 8;
const FAN_NODE_RADIUS = 5;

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

const writeUrl = ( { book, chapter, verse } ) =>
	`?${ new URLSearchParams( {
		verse: `${ book }.${ chapter }.${ verse }`,
	} ) }`;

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
const layoutRing = ( nodes ) => {
	const gaps = nodes.map( ( { forms }, index ) => {
		const next = nodes[ ( index + 1 ) % nodes.length ];
		const letters = forms[ 0 ].length + next.forms[ 0 ].length;
		return ( letters / 2 ) * LETTER_WIDTH + LABEL_GAP;
	} );
	const radius = Math.max(
		MIN_RADIUS,
		( nodes.length * Math.max( WORD_GAP, ...gaps ) ) / ( 2 * Math.PI )
	);
	return {
		radius,
		placed: nodes.map( ( node, index ) => {
			const angle = ( index / nodes.length ) * 2 * Math.PI - Math.PI / 2;
			return {
				...node,
				x: radius * Math.cos( angle ),
				y: radius * Math.sin( angle ),
			};
		} ),
	};
};

const getAngle = ( { x, y } ) => Math.atan2( y, x );

// What to show for a word: its verses, and a button if there are more.
const getFanItems = ( found, limit ) => {
	const items = found.slice( 0, limit ).map( ( reference ) => ( {
		label:
			getReferenceText( reference ) +
			( reference.count > 1 ? ` ×${ reference.count }` : '' ),
		reference,
	} ) );
	const left = found.length - items.length;
	if ( left ) {
		items.push( {
			label: `Show more (${ left.toLocaleString() } left)`,
			isMore: true,
		} );
	} else if ( ! items.length ) {
		items.push( { label: 'Only in this verse' } );
	}
	return items;
};

// In rows fanning out from a word, away from the centre, in the room it has.
const layoutFan = ( items, word, ringRadius, room ) => {
	const middle = getAngle( word );
	// So that the verses are read left to right, or down the page.
	const direction = Math.sin( middle ) > Math.cos( middle ) ? -1 : 1;
	const labelLength =
		Math.max( ...items.map( ( { label } ) => label.length ) ) *
			FAN_LETTER_WIDTH +
		FAN_NODE_RADIUS * 2;
	const placed = [];
	let radius = ringRadius + FAN_GAP;
	while ( placed.length < items.length ) {
		const halfAngle = Math.min(
			MAX_FAN_ANGLE / 2,
			Math.acos( ( ringRadius + FAN_CLEARANCE ) / radius )
		);
		const start = middle - Math.min( halfAngle, room.before );
		const end = middle + Math.min( halfAngle, room.after );
		const row = items.slice(
			placed.length,
			placed.length +
				Math.max(
					1,
					Math.floor( ( ( end - start ) * radius ) / FAN_SPACING )
				)
		);
		// As near to being centred on the word as there's room for.
		const halfRow = ( row.length * FAN_SPACING ) / radius / 2;
		const rowMiddle = Math.max(
			start + halfRow,
			Math.min( end - halfRow, middle )
		);
		row.forEach( ( item, index ) => {
			const angle =
				rowMiddle +
				( direction *
					( index - ( row.length - 1 ) / 2 ) *
					FAN_SPACING ) /
					radius;
			const cos = Math.cos( angle );
			const sin = Math.sin( angle );
			placed.push( {
				...item,
				angle: ( angle * 180 ) / Math.PI,
				isFlipped: cos < -0.001,
				x: radius * cos,
				y: radius * sin,
				endX: ( radius + labelLength ) * cos,
				endY: ( radius + labelLength ) * sin,
			} );
		} );
		radius += labelLength + FAN_SPACING;
	}
	return placed;
};

// The area to draw: the ring, and any verses fanning out of it.
const getBounds = ( radius, fan ) => {
	const edge = radius + MARGIN;
	const xs = [ -edge, edge, ...fan.map( ( { endX } ) => endX ) ];
	const ys = [ -edge, edge, ...fan.map( ( { endY } ) => endY ) ];
	const left = Math.min( ...xs ) - FAN_SPACING;
	const top = Math.min( ...ys ) - FAN_SPACING;
	return {
		left,
		top,
		width: Math.max( ...xs ) + FAN_SPACING - left,
		height: Math.max( ...ys ) + FAN_SPACING - top,
	};
};

const wordColor = ( strongs ) =>
	getStrongsColor( strongs ? strongs.substring( 1 ) : '' );

const Word = ( { node, entry, isOpen, onToggle } ) => {
	const { strongs, forms, count, x, y } = node;
	const isBelow = y > 0;
	const drawing = (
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
				// Outside the ring, clear of the word's line.
				y={ isBelow ? NODE_RADIUS + 20 : -NODE_RADIUS - 24 }
				textAnchor="middle"
			>
				<tspan className={ styles.form } x={ 0 }>
					{ stripPointing( forms[ 0 ] ) }
				</tspan>
				<tspan className={ styles.number } x={ 0 } dy="1.4em">
					{ [ strongs, count > 1 && `×${ count }` ]
						.filter( Boolean )
						.join( ' ' ) }
				</tspan>
			</text>
		</>
	);
	const transform = `translate(${ x },${ y })`;
	return strongs ? (
		<g
			className={ styles.node }
			role="button"
			tabIndex={ 0 }
			aria-expanded={ isOpen }
			transform={ transform }
			onClick={ onToggle }
			onKeyDown={ activateOnKey( onToggle ) }
		>
			{ drawing }
		</g>
	) : (
		<g transform={ transform }>{ drawing }</g>
	);
};

Word.propTypes = {
	node: PropTypes.shape( {
		strongs: PropTypes.string,
		forms: PropTypes.arrayOf( PropTypes.string ).isRequired,
		count: PropTypes.number.isRequired,
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
	} ).isRequired,
	// The word in Strong's dictionary.
	entry: PropTypes.shape( {
		lemma: PropTypes.string,
		translit: PropTypes.string,
		xlit: PropTypes.string,
		kjv_def: PropTypes.string,
	} ),
	// Whether the word's verses are showing.
	isOpen: PropTypes.bool.isRequired,
	onToggle: PropTypes.func.isRequired,
};

// A verse a word is used in, the button for more of them, or a note if there
// are none.
const FanItem = ( { item, color, onGoTo, onMore } ) => {
	const { label, reference, isMore, angle, isFlipped, x, y } = item;
	const drawing = (
		<>
			<circle r={ FAN_NODE_RADIUS } fill={ color } />
			<text
				className={ styles.fanLabel }
				x={ ( isFlipped ? -1 : 1 ) * FAN_NODE_RADIUS * 2 }
				textAnchor={ isFlipped ? 'end' : 'start' }
				dominantBaseline="central"
			>
				{ label }
			</text>
		</>
	);
	const transform = `translate(${ x },${ y }) rotate(${
		isFlipped ? angle + 180 : angle
	})`;
	if ( reference ) {
		return (
			<a
				className={ styles.node }
				href={ writeUrl( reference ) }
				transform={ transform }
				onClick={ ( event ) => {
					// Leave opening in a new tab or window to the browser.
					if ( event.metaKey || event.ctrlKey || event.shiftKey ) {
						return;
					}
					event.preventDefault();
					onGoTo( reference );
				} }
			>
				{ drawing }
			</a>
		);
	}
	if ( isMore ) {
		return (
			<g
				className={ styles.node }
				role="button"
				tabIndex={ 0 }
				transform={ transform }
				onClick={ onMore }
				onKeyDown={ activateOnKey( onMore ) }
			>
				{ drawing }
			</g>
		);
	}
	return <g transform={ transform }>{ drawing }</g>;
};

FanItem.propTypes = {
	item: PropTypes.shape( {
		label: PropTypes.string.isRequired,
		reference: PropTypes.object,
		isMore: PropTypes.bool,
		angle: PropTypes.number.isRequired,
		isFlipped: PropTypes.bool.isRequired,
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
	} ).isRequired,
	color: PropTypes.string,
	onGoTo: PropTypes.func.isRequired,
	onMore: PropTypes.func.isRequired,
};

export default function VerseMap() {
	const [ reference, setReference ] = useState( readUrl );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// The words whose verses are showing, each { strongs, verses, limit }, where
	// limit is how many of them to show.
	const [ openWords, setOpenWords ] = useState( [] );
	// The last word to be opened or have more verses shown.
	const [ latestWord, setLatestWord ] = useState( null );
	const fanRef = useRef( null );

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
			setOpenWords( [] );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const goTo = ( newReference ) => {
		window.history.pushState( null, '', writeUrl( newReference ) );
		setReference( newReference );
		setOpenWords( [] );
	};

	const toggleWord = ( strongs ) => {
		if ( openWords.some( ( word ) => word.strongs === strongs ) ) {
			setOpenWords(
				openWords.filter( ( word ) => word.strongs !== strongs )
			);
			setLatestWord( null );
			return;
		}
		// The verse at the centre is left out, as it's already on the map.
		const verses = getWordVerses( data.text, strongs ).filter(
			( found ) =>
				getReferenceText( found ) !== getReferenceText( reference )
		);
		setOpenWords( [
			...openWords,
			{ strongs, verses, limit: VERSES_STEP },
		] );
		setLatestWord( strongs );
	};

	const showMore = ( strongs ) => {
		setOpenWords(
			openWords.map( ( word ) =>
				word.strongs === strongs
					? { ...word, limit: word.limit + VERSES_STEP }
					: word
			)
		);
		setLatestWord( strongs );
	};

	const { book = '', chapter = '', verse = '' } = reference || {};
	const verseCounts = getVerseCounts( book );
	const title = reference ? getReferenceText( reference ) : '';

	useEffect( () => {
		document.title = `${ title || 'Verse map' } · sync.bible`;
	}, [ title ] );

	const ring = useMemo( () => {
		if ( ! data || ! reference ) {
			return null;
		}
		return layoutRing(
			getVerseNodes(
				data.text[ reference.book ]?.[ reference.chapter - 1 ]?.[
					reference.verse - 1
				]
			)
		);
	}, [ data, reference ] );

	// The verses fanning out from each open word.
	const fans = useMemo( () => {
		if ( ! ring ) {
			return [];
		}
		const words = openWords.map( ( { strongs } ) =>
			ring.placed.find( ( node ) => node.strongs === strongs )
		);
		const sectors = getFanSectors( words.map( getAngle ) );
		return openWords.map(
			( { strongs, verses: found, limit }, index ) => ( {
				strongs,
				word: words[ index ],
				items: layoutFan(
					getFanItems( found, limit ),
					words[ index ],
					ring.radius,
					sectors[ index ]
				),
			} )
		);
	}, [ ring, openWords ] );

	// The verses can be out of view when the map is too big for the screen.
	useEffect( () => {
		fanRef.current?.scrollIntoView( { block: 'center', inline: 'center' } );
	}, [ fans ] );

	const bounds =
		ring &&
		getBounds(
			ring.radius,
			fans.flatMap( ( { items } ) => items )
		);

	let message = null;
	if ( error ) {
		message = error;
	} else if ( ! reference ) {
		message = "There's no such verse. Choose one above.";
	} else if ( ! data ) {
		message = 'Loading…';
	} else if ( ! ring.placed.length ) {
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
			</header>

			{ message && (
				<p className={ styles.message } role="status">
					{ message }
				</p>
			) }

			{ ! message && (
				<div className={ styles.canvas }>
					<svg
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
						<g className={ styles.edges }>
							{ ring.placed.map( ( { id, strongs, x, y } ) => (
								<line
									key={ id }
									x2={ x }
									y2={ y }
									stroke={ wordColor( strongs ) }
								/>
							) ) }
							{ fans.map( ( { strongs, word, items } ) =>
								items.map( ( { label, x, y } ) => (
									<line
										key={ `${ strongs } ${ label }` }
										x1={ word.x }
										y1={ word.y }
										x2={ x }
										y2={ y }
										stroke={ wordColor( strongs ) }
									/>
								) )
							) }
						</g>
						<text
							className={ styles.verse }
							textAnchor="middle"
							dominantBaseline="central"
						>
							{ title }
						</text>
						{ ring.placed.map( ( node ) => (
							<Word
								key={ node.id }
								node={ node }
								entry={ data.dictionary[ node.strongs ] }
								isOpen={ openWords.some(
									( { strongs } ) => strongs === node.strongs
								) }
								onToggle={ () => toggleWord( node.strongs ) }
							/>
						) ) }
						{ fans.map( ( { strongs, items } ) => (
							<g
								key={ strongs }
								ref={ strongs === latestWord ? fanRef : null }
							>
								{ items.map( ( item ) => (
									<FanItem
										// The same for each batch, so that the button
										// keeps the focus.
										key={
											item.isMore ? 'more' : item.label
										}
										item={ item }
										color={ wordColor( strongs ) }
										onGoTo={ goTo }
										onMore={ () => showMore( strongs ) }
									/>
								) ) }
							</g>
						) ) }
					</svg>
				</div>
			) }
		</div>
	);
}
