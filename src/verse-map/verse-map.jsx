// External
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';

// Internal
import bible from '../data/bible.js';
import { getReferenceFromString, getReferenceText } from '../lib/reference.js';
import stripPointing from '../lib/strip-pointing.js';
import { getVerseNodes } from '../lib/verse-map.js';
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

const getVerseCounts = ( book ) =>
	verses[ books.findIndex( ( [ name ] ) => name === book ) ] || [];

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
		size: 2 * ( radius + MARGIN ),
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

const wordColor = ( strongs ) =>
	getStrongsColor( strongs ? strongs.substring( 1 ) : '' );

const Word = ( { node, entry } ) => {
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
		<a
			className={ styles.node }
			href={ `../wordtree/?strongs=${ strongs }` }
			transform={ transform }
		>
			{ drawing }
		</a>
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
};

export default function VerseMap() {
	const [ reference, setReference ] = useState( readUrl );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );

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
		const onPopState = () => setReference( readUrl() );
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const goTo = ( newReference ) => {
		window.history.pushState( null, '', writeUrl( newReference ) );
		setReference( newReference );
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
							-ring.size / 2,
							-ring.size / 2,
							ring.size,
							ring.size,
						].join( ' ' ) }
						style={ {
							minHeight: ring.size * MIN_SCALE,
							minWidth: ring.size * MIN_SCALE,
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
							/>
						) ) }
					</svg>
				</div>
			) }
		</div>
	);
}
