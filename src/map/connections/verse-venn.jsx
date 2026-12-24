// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import tinycolor from 'tinycolor2';

// Internal
import { getNearby } from '../lib/cross-reference-map.js';
import { FIRST_VERSES } from '../lib/map-address.js';
import {
	getReferenceFromString,
	getReferenceText,
} from '../../lib/reference.js';
import { isRareWord } from '../lib/shared-words.js';
import stripPointing from '../../lib/strip-pointing.js';
import { DOT_SPACE, getRegions, placeCircles, placeDots } from '../lib/venn.js';
import { getVerseSets } from '../lib/verse-venn.js';
import { isStrongs } from '../../lib/word.js';
import { keepNameWithin, MARGIN, useSize } from './layout.js';
import styles from './styles.module.scss';
import VennGrid from './venn-grid.jsx';

// Room above and below the circles for their names, and from a circle's edge to
// the baseline of its name.
const NAME_ROOM = 40;
const NAME_ABOVE = 8;
const NAME_BELOW = 22;
// How big a dot is, against the space between dots, and the most it can be.
const DOT_SHARE = 0.36;
const MOST_DOT = 10;
// From a dot to its word, and half the widest word, to keep it on the page.
const WORD_GAP = 8;
const WORD_SPACE = 80;
// How far a circle's name is moved away from the others', against how far the
// circle is from the middle.
const NAME_SPREAD = 0.4;
// The circles are all the one colour, as the words have their own.
const CIRCLE_COLOR = 'var(--color)';

/**
 * A Venn diagram of the open verses, as circles or rectangles: each verse's
 * words are in it, and the words verses share are where they overlap. In the
 * circles each word is a dot in its colour, named when it's hovered. Clicking a
 * word adds it to the map, or takes it off if it's on it.
 */
export default function VerseVenn( {
	data,
	opened,
	context,
	uses,
	getColor,
	isRectangles,
	controls,
	active,
	setActive,
	getHref,
	onGo,
} ) {
	// The page changes under the pointer, so it might never leave a word.
	useEffect(
		() => setActive( null ),
		[ setActive, opened, context, uses, isRectangles ]
	);

	const { words, verses, empty } = useMemo( () => {
		const references = opened
			.filter( ( { id } ) => ! isStrongs( id ) )
			.map( ( { id } ) => ( {
				id,
				...getReferenceFromString( id ),
			} ) );
		const found = getVerseSets( {
			references,
			getVerse: ( { book, chapter, verse } ) =>
				data.text[ book ]?.[ chapter - 1 ]?.[ verse - 1 ],
			getNearby: ( reference ) => getNearby( reference, context ),
			isRare: ( strongs ) => isRareWord( data.text, strongs, uses ),
		} );
		const all = references.map( ( reference, index ) => ( {
			id: reference.id,
			name: getReferenceText( reference ),
			color: CIRCLE_COLOR,
			positions: found.sets[ index ].positions,
		} ) );
		return {
			words: found.words.map( ( strongs ) => {
				const lemma = stripPointing(
					data.dictionary[ strongs ]?.lemma || strongs
				);
				return {
					strongs,
					lemma,
					english: data.usualEnglish[ strongs ] || '',
				};
			} ),
			verses: all.filter( ( { positions } ) => positions.length > 0 ),
			// With no words rare enough, so there's nothing to draw.
			empty: all.filter( ( { positions } ) => ! positions.length ),
		};
	}, [ data, opened, context, uses ] );
	const regions = useMemo( () => getRegions( verses ), [ verses ] );
	const shared = regions
		.filter( ( { sets } ) => sets.length > 1 )
		.reduce( ( sum, { positions } ) => sum + positions.length, 0 );

	const getWordProps = ( { strongs, lemma, english } ) => {
		const isOpen = opened.some( ( { id } ) => id === strongs );
		const color = getColor( strongs );
		return {
			className: classnames(
				isRectangles ? styles.vennWordName : styles.vennDot,
				isOpen && styles.open,
				active?.strongs === strongs && styles.active
			),
			style: {
				'--word': color,
				'--on-word': tinycolor( color ).isDark() ? '#fff' : '#000',
			},
			href: getHref( {
				opened: isOpen
					? opened.filter( ( { id } ) => id !== strongs )
					: [ ...opened, { id: strongs, limit: FIRST_VERSES } ],
			} ),
			title: [
				lemma,
				english,
				strongs,
				isOpen ? '– remove from the map' : '– add to the map',
			]
				.filter( Boolean )
				.join( ' ' ),
		};
	};

	const renderCell = ( positions ) => (
		<>
			<h2>
				{ positions.length }{ ' ' }
				{ positions.length === 1 ? 'word' : 'words' }
			</h2>
			<ul>
				{ positions.map( ( position ) => {
					const word = words[ position ];
					return (
						<li key={ word.strongs }>
							<a
								{ ...getWordProps( word ) }
								onPointerEnter={ () =>
									setActive( { strongs: word.strongs } )
								}
								onPointerLeave={ () => setActive( null ) }
								onClick={ onGo }
								onFocus={ () =>
									setActive( { strongs: word.strongs } )
								}
								onBlur={ () => setActive( null ) }
							>
								{ word.lemma } { word.english }
							</a>
						</li>
					);
				} ) }
			</ul>
		</>
	);

	const names = empty.map( ( { name } ) => name ).join( ', ' );
	const emptyNote =
		empty.length > 0 &&
		( uses === Infinity
			? `No words to show for ${ names }.`
			: `No words this rare in ${ names }.` );

	return (
		<>
			{ controls &&
				verses.length > 1 &&
				createPortal(
					<span className={ styles.count }>
						{ shared } shared { shared === 1 ? 'word' : 'words' }
					</span>,
					controls
				) }
			{ emptyNote && <p className={ styles.message }>{ emptyNote }</p> }
			{ verses.length > 0 &&
				( isRectangles ? (
					<VennGrid sets={ verses } renderCell={ renderCell } />
				) : (
					<Circles
						verses={ verses }
						regions={ regions }
						words={ words }
						getWordProps={ getWordProps }
						active={ active }
						setActive={ setActive }
						onGo={ onGo }
					/>
				) ) }
		</>
	);
}

function Circles( {
	verses,
	regions,
	words,
	getWordProps,
	active,
	setActive,
	onGo,
} ) {
	const svgRef = useRef();
	const size = useSize( svgRef );
	// Whether the dot being clicked or tapped was already named.
	const wasNamed = useRef( false );
	const placed = useMemo( () => {
		const circles = placeCircles( verses );
		return { circles, dots: placeDots( circles, regions ) };
	}, [ verses, regions ] );

	// From the diagram's units to the page, to fit it all in.
	const layout = useMemo( () => {
		if ( ! size ) {
			return null;
		}
		const all = [
			...placed.circles,
			...[ ...placed.dots.values() ].map( ( dot ) => ( {
				...dot,
				r: DOT_SHARE * DOT_SPACE,
			} ) ),
		];
		const left = Math.min( ...all.map( ( { x, r } ) => x - r ) );
		const right = Math.max( ...all.map( ( { x, r } ) => x + r ) );
		const top = Math.min( ...all.map( ( { y, r } ) => y - r ) );
		const bottom = Math.max( ...all.map( ( { y, r } ) => y + r ) );
		const scale = Math.max(
			Math.min(
				( size.width - 2 * MARGIN ) / ( right - left ),
				( size.height - 2 * NAME_ROOM - 2 * MARGIN ) / ( bottom - top )
			),
			0
		);
		const toPage = ( { x, y } ) => ( {
			x: ( x - ( left + right ) / 2 ) * scale + size.width / 2,
			y: ( y - ( top + bottom ) / 2 ) * scale + size.height / 2,
		} );
		return {
			circles: placed.circles.map( ( circle ) => ( {
				...toPage( circle ),
				r: circle.r * scale,
				// Those in the bottom half are named below.
				isNamedBelow: circle.y > ( top + bottom ) / 2 + 1e-6,
			} ) ),
			dots: [ ...placed.dots.entries() ].map( ( [ position, dot ] ) => ( {
				word: words[ position ],
				...toPage( dot ),
			} ) ),
			r: Math.min( DOT_SPACE * DOT_SHARE * scale, MOST_DOT ),
		};
	}, [ size, placed, words ] );

	const activeDot = layout?.dots.find(
		( { word } ) => word.strongs === active?.strongs
	);

	return (
		<svg ref={ svgRef } className={ styles.arcs } aria-hidden="true">
			{ layout && (
				<>
					{ layout.circles.map( ( { x, y, r }, index ) => (
						<circle
							key={ verses[ index ].id }
							className={ styles.vennCircle }
							style={ { '--link': verses[ index ].color } }
							cx={ x }
							cy={ y }
							r={ r }
						/>
					) ) }
					{ layout.dots.map( ( { word, x, y } ) => {
						const { title, ...props } = getWordProps( word );
						return (
							<a
								key={ word.strongs }
								{ ...props }
								tabIndex={ -1 }
								onPointerEnter={ ( event ) =>
									event.pointerType === 'mouse' &&
									setActive( { strongs: word.strongs } )
								}
								onPointerLeave={ ( event ) =>
									event.pointerType === 'mouse' &&
									setActive( null )
								}
								onPointerDown={ ( event ) => {
									wasNamed.current =
										event.pointerType === 'mouse' ||
										active?.strongs === word.strongs;
								} }
								onClick={ ( event ) => {
									// There's no hovering on a touch screen, so
									// the first tap names it.
									if ( ! wasNamed.current ) {
										event.preventDefault();
										setActive( { strongs: word.strongs } );
									} else {
										onGo( event );
									}
								} }
							>
								<title>{ title }</title>
								<circle cx={ x } cy={ y } r={ layout.r } />
							</a>
						);
					} ) }
					{ layout.circles.map(
						( { x, y, r, isNamedBelow }, index ) => (
							<text
								key={ verses[ index ].id }
								className={ styles.vennName }
								x={ keepNameWithin(
									x + ( x - size.width / 2 ) * NAME_SPREAD,
									verses[ index ].name,
									size.width
								) }
								y={
									isNamedBelow
										? y + r + NAME_BELOW
										: y - r - NAME_ABOVE
								}
								textAnchor="middle"
							>
								{ verses[ index ].name }
							</text>
						)
					) }
					{ activeDot && (
						<text
							className={ classnames(
								styles.vennPassageName,
								styles.active
							) }
							x={ Math.max(
								WORD_SPACE,
								Math.min( activeDot.x, size.width - WORD_SPACE )
							) }
							y={ activeDot.y - layout.r - WORD_GAP }
							textAnchor="middle"
						>
							{ activeDot.word.lemma } { activeDot.word.english }
						</text>
					) }
				</>
			) }
		</svg>
	);
}

Circles.propTypes = {
	// { id, name, color, positions } for each verse with words.
	verses: PropTypes.array.isRequired,
	regions: PropTypes.array.isRequired,
	// { strongs, lemma, english } by position.
	words: PropTypes.array.isRequired,
	// A word's link's props.
	getWordProps: PropTypes.func.isRequired,
	active: PropTypes.object,
	setActive: PropTypes.func.isRequired,
	onGo: PropTypes.func.isRequired,
};

VerseVenn.propTypes = {
	// { text, dictionary, usualEnglish }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it.
	opened: PropTypes.array.isRequired,
	// How many verses either side of a verse have their words in its circle.
	context: PropTypes.number.isRequired,
	// How many verses a word can be in to be shown.
	uses: PropTypes.number.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	isRectangles: PropTypes.bool.isRequired,
	// Where in the header to put the count.
	controls: PropTypes.object,
	// What's hovered, as map-page has it.
	active: PropTypes.object,
	setActive: PropTypes.func.isRequired,
	getHref: PropTypes.func.isRequired,
	onGo: PropTypes.func.isRequired,
};
