// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo, useRef } from 'react';

// Internal
import { getAngle, getCurve, getPoint } from '../lib/circle.js';
import {
	getArcEnds,
	getReferenceAt,
	getVerseName,
} from '../lib/cross-reference-map.js';
import { getLinkColor, toCssColor } from '../lib/link-color.js';
import Books from './books.jsx';
import CircleBooks from './circle-books.jsx';
import { getCircle, getScale, useSize } from './layout.js';
import styles from './styles.module.scss';

// Room above the arcs for the name of the one that's hovered.
const TOP = 32;
// So that links within a chapter still stand out from the books.
const MIN_RISE = 14;
// Half the widest name, to keep it within the page, and for two of them.
const NAME_SPACE = 90;
const PAIR_SPACE = 170;
// Half the width of a letter in a name, for the longest ones.
const LETTER_SPACE = 4.8;
// From a verse to its name, when it's not on an arc.
const NAME_RISE = 14;
// More arcs than this fade further when others are picked out.
const MANY = 200;
// How much more or less each of several arcs between the same two verses bows.
const FAN_STEP = 0.08;

// 1 for an arc on its own, and around 1 for one of several, so they sit side by
// side.
const getBow = ( { fan = 0, fans = 1 } ) =>
	1 + ( fan - ( fans - 1 ) / 2 ) * FAN_STEP;

// Where a verse is, and each arc's path, where it ends and where to name it.
// Top is how high the arcs may go, and the line is where the word lines put it
// if they're under the arcs.
const getLineArcs = ( size, arcs, top ) => {
	const scale = getScale( size, top === TOP ? TOP + MIN_RISE : top );
	const { line, toX } = scale;
	const getDistance = ( { from, to } ) => Math.abs( to - from );
	const furthest = Math.max( ...arcs.map( getDistance ) );
	return {
		scale,
		toPoint: ( position ) => ( { x: toX( position + 0.5 ), y: line } ),
		arcs: arcs.map( ( arc ) => {
			const from = toX( arc.from + 0.5 );
			const to = toX( arc.to + 0.5 );
			const share = getDistance( arc ) / furthest;
			const rise = Math.min(
				Math.max( share * ( line - top ), MIN_RISE ) * getBow( arc ),
				line - top
			);
			const radius = Math.abs( to - from ) / 2;
			return {
				...arc,
				end: { x: to, y: line },
				name: { x: ( from + to ) / 2, y: line - rise - 10 },
				path: `M${ from },${ line } A${ radius },${ rise } 0 0 ${
					to > from ? 1 : 0
				} ${ to },${ line }`,
			};
		} ),
	};
};

const getCircleArcs = ( size, arcs ) => {
	const circle = getCircle( size );
	return {
		circle,
		toPoint: ( position ) => getPoint( circle, getAngle( position + 0.5 ) ),
		arcs: arcs.map( ( arc ) => {
			const { start, control, end, middle } = getCurve(
				circle,
				arc.from,
				arc.to,
				MIN_RISE
			);
			// Further from or nearer to the straight line between the ends.
			const bow = getBow( arc );
			control.x =
				( start.x + end.x ) / 2 +
				( control.x - ( start.x + end.x ) / 2 ) * bow;
			control.y =
				( start.y + end.y ) / 2 +
				( control.y - ( start.y + end.y ) / 2 ) * bow;
			return {
				...arc,
				end,
				name: { x: middle.x, y: middle.y - 10 },
				path: `M${ start.x },${ start.y } Q${ control.x },${ control.y } ${ end.x },${ end.y }`,
			};
		} ),
	};
};

/** The verses' links, across a line or circle of every verse in the Bible. */
export default function Arcs( {
	arcs,
	listed,
	positions,
	meetings = [],
	isCircle,
	isOver = false,
	top = TOP,
	getSearchWith,
	getSearchWithWord,
	nameLink,
	active,
	setActive,
	onGo,
} ) {
	const svgRef = useRef();
	const size = useSize( svgRef );

	const layout = useMemo( () => {
		if ( ! size ) {
			return null;
		}
		return {
			...( isCircle ? getCircleArcs : getLineArcs )( size, arcs, top ),
			listedPositions: listed.map( ( { position } ) => position ),
		};
	}, [ size, arcs, listed, isCircle, top ] );

	const isActive = ( { id, from, to, strongs, words } ) => {
		if ( active.strongs ) {
			return words
				? words.includes( active.strongs )
				: strongs === active.strongs;
		}
		return active.arc
			? id === active.arc
			: from === active.position || to === active.position;
	};

	const getName = ( position ) => getVerseName( getReferenceAt( position ) );
	const isOwnActive = positions.includes( active?.position );

	// The name of what's active, and where it goes.
	const getActiveName = () => {
		const found = layout.arcs.filter( isActive );
		if (
			active.arc ||
			( found.length === 1 && ! isOwnActive && ! active.isDot )
		) {
			const [ arc ] = found;
			const isPair = active.arc && positions.length > 1;
			if ( ! arc ) {
				return null;
			}
			// A passage is named by its verses.
			const toName = arc.label || getName( arc.to );
			const verseName = isPair
				? `${ getName( arc.from ) } – ${ toName }`
				: toName;
			// With the word that makes it, if a word does.
			const isWord = arc.strongs && nameLink;
			const text = isWord
				? nameLink( verseName, arc.strongs )
				: verseName;
			return {
				...arc.name,
				space: Math.max(
					isPair || isWord ? PAIR_SPACE : NAME_SPACE,
					text.length * LETTER_SPACE
				),
				text,
			};
		}
		const { x, y } = layout.toPoint( active.position );
		return {
			x,
			y: y - NAME_RISE,
			space: NAME_SPACE,
			// A passage in the list is named by its verses, and a dot by the
			// one that clicking it adds.
			text:
				( ! active.isDot &&
					listed.find(
						( { position } ) => position === active.position
					)?.name ) ||
				getName( active.position ),
		};
	};
	// A word's arcs are named in the list, and the word lines name their own.
	const activeName =
		layout &&
		( active?.arc || active?.position !== undefined ) &&
		getActiveName();

	// An arc that words make adds the next of them that isn't open, and others
	// add the verse they go to.
	const getArcHref = ( arc ) => {
		if ( arc.words ) {
			return arc.next && getSearchWithWord( arc.next );
		}
		return positions.includes( arc.to )
			? undefined
			: getSearchWith( arc.reference );
	};

	const renderArc = ( arc ) => (
		<a
			key={ arc.id }
			href={ getArcHref( arc ) }
			className={ classnames(
				styles.arc,
				active && ! isActive( arc ) && styles.faded
			) }
			style={ {
				'--link':
					arc.color || toCssColor( getLinkColor( arc.from, arc.to ) ),
				'--width': arc.width,
			} }
			// The list below has the same links for the keyboard.
			tabIndex={ -1 }
			onPointerEnter={ ( event ) =>
				event.pointerType === 'mouse' && setActive( { arc: arc.id } )
			}
			onPointerLeave={ ( event ) =>
				event.pointerType === 'mouse' && setActive( null )
			}
			onClick={ ( event ) => {
				// There's no hovering on a touch screen, so the first tap
				// names it.
				if ( active?.arc !== arc.id ) {
					event.preventDefault();
					setActive( { arc: arc.id } );
				} else if ( getArcHref( arc ) ) {
					onGo( event );
				}
			} }
		>
			<path className={ styles.target } d={ arc.path } />
			<path className={ styles.line } d={ arc.path } />
		</a>
	);

	// Where arcs end, which adds the verse there whatever made the arc.
	const renderEnd = ( arc ) => (
		<a
			key={ arc.to }
			href={ getSearchWith( getReferenceAt( arc.to ) ) }
			className={ classnames(
				styles.arc,
				styles.end,
				active && ! isActive( arc ) && styles.faded
			) }
			style={ {
				'--link':
					arc.color || toCssColor( getLinkColor( arc.from, arc.to ) ),
			} }
			tabIndex={ -1 }
			onPointerEnter={ ( event ) =>
				event.pointerType === 'mouse' &&
				setActive( { position: arc.to, isDot: true } )
			}
			onPointerLeave={ ( event ) =>
				event.pointerType === 'mouse' && setActive( null )
			}
			onClick={ ( event ) => {
				// The first tap on a touch screen names it.
				if ( ! active?.isDot || active.position !== arc.to ) {
					event.preventDefault();
					setActive( { position: arc.to, isDot: true } );
				} else {
					onGo( event );
				}
			} }
		>
			<circle
				className={ styles.endTarget }
				cx={ arc.end.x }
				cy={ arc.end.y }
				r={ 7 }
			/>
			<circle cx={ arc.end.x } cy={ arc.end.y } r={ 4 } />
		</a>
	);

	// What's active on top of the rest.
	const getDrawn = () =>
		active
			? [
					...layout.arcs.filter( ( arc ) => ! isActive( arc ) ),
					...layout.arcs.filter( isActive ),
			  ]
			: layout.arcs;
	const drawn = layout ? getDrawn() : [];

	return (
		<svg
			ref={ svgRef }
			className={ classnames(
				styles.arcs,
				arcs.length > MANY && styles.many,
				isOver && styles.over
			) }
			aria-hidden="true"
		>
			{ layout && (
				<>
					{ layout.circle ? (
						<CircleBooks
							circle={ layout.circle }
							positions={ layout.listedPositions }
							own={ positions }
						/>
					) : (
						<Books
							scale={ layout.scale }
							width={ size.width }
							positions={ layout.listedPositions }
							own={ positions }
						/>
					) }
					{ drawn.map( renderArc ) }
					{ getArcEnds( drawn, [ ...positions, ...meetings ] ).map(
						renderEnd
					) }
					{ meetings
						.filter(
							( position ) => ! positions.includes( position )
						)
						.map( ( position ) => {
							const { x, y } = layout.toPoint( position );
							// Not from the list, which may group it into a passage.
							const reference = getReferenceAt( position );
							return (
								<a
									key={ position }
									href={ getSearchWith( reference ) }
									className={ classnames(
										styles.meeting,
										active?.position === position &&
											styles.active
									) }
									tabIndex={ -1 }
									onPointerEnter={ ( event ) =>
										event.pointerType === 'mouse' &&
										setActive( { position } )
									}
									onPointerLeave={ ( event ) =>
										event.pointerType === 'mouse' &&
										setActive( null )
									}
									onClick={ ( event ) => {
										// The first tap on a touch screen names it.
										if ( active?.position !== position ) {
											event.preventDefault();
											setActive( { position } );
										} else {
											onGo( event );
										}
									} }
								>
									<circle cx={ x } cy={ y } r={ 5 } />
								</a>
							);
						} ) }
					{ positions.map( ( position ) => {
						const { x, y } = layout.toPoint( position );
						return (
							<circle
								key={ position }
								className={ styles.own }
								cx={ x }
								cy={ y }
								r={ 6 }
							/>
						);
					} ) }
					{ activeName && (
						<text
							className={ styles.name }
							x={ Math.max(
								activeName.space,
								Math.min(
									activeName.x,
									size.width - activeName.space
								)
							) }
							y={ activeName.y }
							textAnchor="middle"
						>
							{ activeName.text }
						</text>
					) }
				</>
			) }
		</svg>
	);
}

Arcs.propTypes = {
	// As getVerseLinks gives them, each with a colour if it isn't by how far
	// apart its verses are, and a width if it isn't 2. A link to a passage has
	// its name as its label, the words that make it, the one it's named with
	// as strongs, and the one that clicking it adds as next, if any.
	arcs: PropTypes.array.isRequired,
	listed: PropTypes.array.isRequired,
	// Where the verses on the map are.
	positions: PropTypes.arrayOf( PropTypes.number ).isRequired,
	// Whether it's over the word lines, which have the pointer except on its
	// arcs and dots.
	isOver: PropTypes.bool,
	// How high the arcs may go along a line.
	top: PropTypes.number,
	// Where to put a dot for a verse linked by two or more words.
	meetings: PropTypes.arrayOf( PropTypes.number ),
	isCircle: PropTypes.bool.isRequired,
	// Gives the address with another verse added.
	getSearchWith: PropTypes.func.isRequired,
	// Gives the address with a word added, if any arcs are made by words.
	getSearchWithWord: PropTypes.func,
	// Called with a verse's name and a word's Strong's number, for the name
	// of an arc a word makes.
	nameLink: PropTypes.func,
	// { arc }, { position }, with isDot if it's from its dot, or { strongs }.
	active: PropTypes.object,
	setActive: PropTypes.func.isRequired,
	// Called with the click on a link that adds a verse.
	onGo: PropTypes.func.isRequired,
};
