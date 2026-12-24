// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { memo, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';

// Internal
import { getAngle, getPoint } from '../lib/circle.js';
import { getReferenceAt, getVerseName } from '../lib/cross-reference-map.js';
import { getRangeName } from '../lib/passages.js';
import { placeWords } from '../lib/word-map.js';
import Books from './books.jsx';
import CircleBooks from './circle-books.jsx';
import { getCircle, getScale, MARGIN, useSize } from './layout.js';
import styles from './styles.module.scss';

// The most room between words, and how much of the circle they may take up.
const WORD_SPACING = 90;
const WORDS_SHARE = 0.45;
// Above the line of books, the row of words.
const WORD_ROW = 40;
const TOP = 120;
// Below the row of words, for anything else drawn along the line.
export const WORDS_TOP = TOP;
// How near the pointer has to be to a line to pick it out.
const REACH = 8;
// Half the widest name, to keep it within the page.
const NAME_SPACE = 90;
// Half the widest name with its word.
const WORD_NAME_SPACE = 170;
const NAME_RISE = 14;

// How wide a line to one verse is, and the widest a line to a passage gets.
const LINE_WIDTH = 1.5;
const MOST_WIDTH = 6;
// The lines are fainter the more there are, so they don't become a blur.
const getOpacity = ( count ) =>
	Math.max( 0.12, Math.min( 0.75, 0.75 * Math.sqrt( 200 / count ) ) );

const getCircleLayout = ( size, count ) => {
	const circle = getCircle( size );
	const most = 2 * Math.sin( Math.PI / Math.max( count, 2 ) );
	return {
		circle,
		toPoint: ( position ) => getPoint( circle, getAngle( position + 0.5 ) ),
		places: placeWords(
			count,
			circle,
			Math.min( WORD_SPACING, most * circle.radius * WORDS_SHARE )
		),
	};
};

const getLineLayout = ( size, count ) => {
	const scale = getScale( size, TOP );
	const spacing = Math.min(
		WORD_SPACING,
		( size.width - MARGIN * 2 ) / Math.max( count, 1 )
	);
	return {
		scale,
		toPoint: ( position ) => ( {
			x: scale.toX( position + 0.5 ),
			y: scale.line,
		} ),
		places: Array.from( { length: count }, ( _, index ) => ( {
			x: size.width / 2 + ( index - ( count - 1 ) / 2 ) * spacing,
			y: WORD_ROW,
		} ) ),
	};
};

// How far a point is from the line between two others.
const getDistance = ( point, start, end ) => {
	const dx = end.x - start.x;
	const dy = end.y - start.y;
	const along = Math.max(
		0,
		Math.min(
			1,
			( ( point.x - start.x ) * dx + ( point.y - start.y ) * dy ) /
				( dx * dx + dy * dy || 1 )
		)
	);
	return Math.hypot(
		point.x - ( start.x + along * dx ),
		point.y - ( start.y + along * dy )
	);
};

// One word's lines, which are only drawn again when they move.
const WordGroup = memo( function WordGroup( { lines, color } ) {
	return (
		<g style={ { '--link': color } }>
			{ lines.map( ( { id, start, end, width } ) => (
				<line
					key={ id }
					style={ { '--width': width } }
					x1={ start.x }
					y1={ start.y }
					x2={ end.x }
					y2={ end.y }
				/>
			) ) }
		</g>
	);
} );

WordGroup.propTypes = {
	lines: PropTypes.array.isRequired,
	color: PropTypes.string.isRequired,
};

/** The words in the middle, with a line to each verse they're in. */
export default function WordLines( {
	words,
	lines,
	verses,
	dictionary,
	getColor,
	nameLink,
	isCircle,
	meetings = [],
	isUnder = false,
	overlay = null,
	active,
	setActive,
	onChoose,
} ) {
	const svgRef = useRef();
	const size = useSize( svgRef );

	const layout = useMemo( () => {
		if ( ! size ) {
			return null;
		}
		const shape = ( isCircle ? getCircleLayout : getLineLayout )(
			size,
			words.length
		);
		const placeOf = Object.fromEntries(
			words.map( ( strongs, index ) => [
				strongs,
				shape.places[ index ],
			] )
		);
		return {
			...shape,
			placeOf,
			lines: lines.map( ( line ) => ( {
				...line,
				// The verses it's to: a passage, or just the one.
				passage: {
					start: line.start ?? line.position,
					end: line.end ?? line.position + 1,
				},
				start: placeOf[ line.strongs ],
				end: shape.toPoint( line.position ),
				// Wider for more of a passage's verses.
				width: Math.min(
					LINE_WIDTH * Math.sqrt( line.count || 1 ),
					MOST_WIDTH
				),
			} ) ),
			positions: verses.map( ( { position } ) => position ),
		};
	}, [ size, isCircle, words, lines, verses ] );

	const byWord = useMemo(
		() =>
			layout &&
			words.map( ( strongs ) => ( {
				strongs,
				lines: layout.lines.filter(
					( line ) => line.strongs === strongs
				),
			} ) ),
		[ layout, words ]
	);

	const isActive = ( line ) =>
		line.id === active?.line ||
		line.strongs === active?.strongs ||
		( active?.position >= line.passage.start &&
			active?.position < line.passage.end );
	const activeLines = active && layout ? layout.lines.filter( isActive ) : [];
	const activeLine = activeLines.find( ( { id } ) => id === active?.line );
	// Under the arcs, which name the verses.
	const namedPosition = isUnder
		? activeLine?.position
		: activeLine?.position ?? active?.position;

	// The line nearest the pointer, if it's near enough.
	const getNearest = ( event ) => {
		const bounds = svgRef.current.getBoundingClientRect();
		const point = {
			x: event.clientX - bounds.left,
			y: event.clientY - bounds.top,
		};
		let nearest = null;
		let least = REACH;
		layout.lines.forEach( ( line ) => {
			const distance = getDistance( point, line.start, line.end );
			if ( distance < least ) {
				least = distance;
				nearest = line;
			}
		} );
		return nearest;
	};

	const choose = ( position ) => onChoose( getReferenceAt( position ) );

	// Words and meetings have their own hovering.
	const isOwnHover = ( event ) =>
		event.target.closest( `.${ styles.wordNode }, .${ styles.meeting }` );

	const renderName = () => {
		const { x, y } = layout.toPoint( namedPosition );
		// A line to a passage is named by its verses.
		const { start, end } = activeLine?.passage || {
			start: namedPosition,
			end: namedPosition + 1,
		};
		const first = getReferenceAt( start );
		const verseName = getRangeName(
			getVerseName( first ),
			first,
			getReferenceAt( end - 1 )
		);
		// A line is named with its word too.
		const isWord = activeLine && nameLink;
		const space = isWord ? WORD_NAME_SPACE : NAME_SPACE;
		return (
			<text
				className={ styles.name }
				x={ Math.max( space, Math.min( x, size.width - space ) ) }
				y={ y - NAME_RISE }
				textAnchor="middle"
			>
				{ isWord
					? nameLink( verseName, activeLine.strongs )
					: verseName }
			</text>
		);
	};

	// The words and the name of what's hovered, which go over the arcs if
	// there are any.
	const renderTop = () => (
		<>
			{ words.map( ( strongs ) => {
				const { x, y } = layout.placeOf[ strongs ];
				// Away from the other words: above those at the top of
				// a ring.
				const isAbove = layout.circle && y < layout.circle.y - 1;
				return (
					<g
						key={ strongs }
						className={ classnames(
							styles.wordNode,
							active?.strongs &&
								active.strongs !== strongs &&
								styles.faded
						) }
						onPointerEnter={ ( event ) =>
							event.pointerType === 'mouse' &&
							setActive( { strongs } )
						}
						// Over the arcs, away from the lines' own
						// hovering.
						onPointerLeave={ ( event ) =>
							overlay &&
							event.pointerType === 'mouse' &&
							setActive( null )
						}
					>
						<circle
							cx={ x }
							cy={ y }
							r={ 11 }
							style={ { fill: getColor( strongs ) } }
						/>
						<text
							x={ x }
							y={ isAbove ? y - 36 : y + 28 }
							textAnchor="middle"
						>
							{ strongs }
						</text>
						<text
							className={ styles.lemma }
							x={ x }
							y={ isAbove ? y - 18 : y + 46 }
							textAnchor="middle"
						>
							{ dictionary?.[ strongs ]?.lemma }
						</text>
					</g>
				);
			} ) }
			{ namedPosition !== undefined && renderName() }
		</>
	);

	const drawing = (
		<svg
			ref={ svgRef }
			className={ classnames(
				styles.arcs,
				active?.line && styles.pointing,
				isUnder && styles.under
			) }
			aria-hidden="true"
			onPointerMove={ ( event ) => {
				if (
					event.pointerType !== 'mouse' ||
					! layout ||
					isOwnHover( event )
				) {
					return;
				}
				const id = getNearest( event )?.id ?? null;
				if ( id !== ( active?.line ?? null ) || ( ! id && active ) ) {
					setActive( id && { line: id } );
				}
			} }
			onPointerLeave={ ( event ) =>
				event.pointerType === 'mouse' && setActive( null )
			}
			onClick={ ( event ) => {
				const nearest =
					layout && ! isOwnHover( event ) && getNearest( event );
				if ( ! nearest ) {
					return;
				}
				// There's no hovering on a touch screen, so the first tap
				// names it.
				if ( active?.line === nearest.id ) {
					choose( nearest.position );
				} else {
					setActive( { line: nearest.id } );
				}
			} }
		>
			{ layout && (
				<>
					{ /* Under the arcs, which draw the books. */ }
					{ ! isUnder &&
						( layout.circle ? (
							<CircleBooks
								circle={ layout.circle }
								positions={ layout.positions }
								own={ [] }
							/>
						) : (
							<Books
								scale={ layout.scale }
								width={ size.width }
								positions={ layout.positions }
								own={ [] }
							/>
						) ) }
					<g
						className={ classnames(
							styles.wordLines,
							active && styles.faded
						) }
						style={ {
							'--opacity': getOpacity( layout.lines.length ),
						} }
					>
						{ byWord.map( ( { strongs, lines: wordLines } ) => (
							<WordGroup
								key={ strongs }
								lines={ wordLines }
								color={ getColor( strongs ) }
							/>
						) ) }
					</g>
					<g className={ styles.activeLines }>
						{ activeLines.map( ( line ) => (
							<g
								key={ line.id }
								style={ {
									'--link': getColor( line.strongs ),
									'--width': line.width + 0.5,
								} }
							>
								<line
									x1={ line.start.x }
									y1={ line.start.y }
									x2={ line.end.x }
									y2={ line.end.y }
								/>
								<circle
									cx={ line.end.x }
									cy={ line.end.y }
									r={ 4 }
								/>
							</g>
						) ) }
					</g>
					{ /* Under the arcs, which have the dots. */ }
					{ ( isUnder ? [] : meetings ).map( ( position ) => {
						const { x, y } = layout.toPoint( position );
						return (
							<circle
								key={ position }
								className={ classnames(
									styles.meeting,
									active?.position === position &&
										styles.active
								) }
								cx={ x }
								cy={ y }
								r={ 5 }
								onPointerEnter={ ( event ) =>
									event.pointerType === 'mouse' &&
									setActive( { position } )
								}
								onClick={ () =>
									// The first tap on a touch screen names it.
									active?.position === position
										? choose( position )
										: setActive( { position } )
								}
							/>
						);
					} ) }
					{ ! overlay && renderTop() }
				</>
			) }
		</svg>
	);
	return (
		<>
			{ drawing }
			{ overlay && layout && createPortal( renderTop(), overlay ) }
		</>
	);
}

WordLines.propTypes = {
	words: PropTypes.arrayOf( PropTypes.string ).isRequired,
	// As getWordLines gives them.
	lines: PropTypes.array.isRequired,
	verses: PropTypes.array.isRequired,
	dictionary: PropTypes.object,
	// Called with a verse's name and a word's Strong's number, for the name
	// of a line.
	nameLink: PropTypes.func,
	getColor: PropTypes.func.isRequired,
	isCircle: PropTypes.bool.isRequired,
	// Where two or more of the words are used near each other.
	meetings: PropTypes.arrayOf( PropTypes.number ),
	// Whether it's under the arcs, which draw the books, the dots and the
	// verses' names.
	isUnder: PropTypes.bool,
	// An svg over the arcs, the same size, to draw the words and the name of
	// what's hovered in.
	overlay: PropTypes.object,
	// { line }, { strongs } or { position }.
	active: PropTypes.object,
	setActive: PropTypes.func.isRequired,
	// Called with a verse that's clicked.
	onChoose: PropTypes.func.isRequired,
};
