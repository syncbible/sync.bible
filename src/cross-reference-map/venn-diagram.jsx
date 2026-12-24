// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo, useRef, useState } from 'react';

// Internal
import { getReferenceAt, getVerseName } from '../lib/cross-reference-map.js';
import { getRegions, groupDots, placeCircles, placeDots } from '../lib/venn.js';
import { MARGIN, useSize } from './layout.js';
import styles from './styles.module.scss';

// Room above and below the circles for their names.
const NAME_ROOM = 40;
// From a circle's edge to the baseline of its name, above or below it.
const NAME_ABOVE = 8;
const NAME_BELOW = 22;
// Half the widest name of a passage, to keep it within the page.
const NAME_SPACE = 90;
// The space between dots, in the diagram's units, as placeDots spaces them.
const DOT_SPACE = 0.6;
// How big a dot is, against the space between dots.
const DOT_SHARE = 0.35;
const LEAST_DOT = 1.5;
const MOST_DOT = 6;
// How far a passage's patch reaches past its dots, against the space between
// them, so neighbouring dots' patches join.
const PATCH_SHARE = 0.6;
// From a passage's highest dot to its name.
const NAME_GAP = 4;

/**
 * An Euler diagram of the open words: a circle for each word's verses, as big
 * as how many it has, overlapping about as much as they share, with a dot for
 * each verse. A passage's dots are together on a patch of their own, named
 * when it's hovered.
 */
export default function VennDiagram( {
	sets,
	getRuns,
	getRunName,
	isOnMap,
	getSearchWith,
	getSearchWithout,
	onGo,
} ) {
	const svgRef = useRef();
	const size = useSize( svgRef );
	// The passage that's hovered, or tapped once on a touch screen, by its
	// first verse.
	const [ active, setActive ] = useState( null );

	const placed = useMemo( () => {
		const circles = placeCircles( sets );
		const regions = getRegions( sets );
		const dots = placeDots( circles, regions, getRuns );
		return {
			circles,
			dots,
			passages: groupDots( dots, regions, getRuns ),
		};
	}, [ sets, getRuns ] );

	// From the diagram's units to the page, to fit it all in.
	const layout = useMemo( () => {
		if ( ! size ) {
			return null;
		}
		const { circles, dots, passages } = placed;
		const xs = [
			...circles.flatMap( ( { x, r } ) => [ x - r, x + r ] ),
			...[ ...dots.values() ].map( ( { x } ) => x ),
		];
		const ys = [
			...circles.flatMap( ( { y, r } ) => [ y - r, y + r ] ),
			...[ ...dots.values() ].map( ( { y } ) => y ),
		];
		const left = Math.min( ...xs );
		const top = Math.min( ...ys );
		const width = Math.max( Math.max( ...xs ) - left, 1e-6 );
		const height = Math.max( Math.max( ...ys ) - top, 1e-6 );
		const scale = Math.min(
			( size.width - 2 * MARGIN ) / width,
			( size.height - 2 * NAME_ROOM - 2 * MARGIN ) / height
		);
		// In the middle of the room.
		const offsetX = ( size.width - width * scale ) / 2 - left * scale;
		const offsetY =
			NAME_ROOM +
			MARGIN +
			( size.height - 2 * NAME_ROOM - 2 * MARGIN - height * scale ) / 2 -
			top * scale;
		const toPage = ( { x, y } ) => ( {
			x: x * scale + offsetX,
			y: y * scale + offsetY,
		} );
		const dot = Math.min(
			Math.max( DOT_SPACE * scale * DOT_SHARE, LEAST_DOT ),
			MOST_DOT
		);
		const shown = passages.map( ( passage ) => {
			const points = [];
			for (
				let position = passage.start;
				position < passage.end;
				position++
			) {
				points.push( { position, ...toPage( dots.get( position ) ) } );
			}
			const place = toPage( passage );
			return {
				...passage,
				points,
				name: getRunName( passage ),
				// Its name's place, within the page.
				x: Math.max(
					NAME_SPACE,
					Math.min( place.x, size.width - NAME_SPACE )
				),
				y: place.y - dot - NAME_GAP,
			};
		} );
		return {
			circles: circles.map( ( circle ) => ( {
				...toPage( circle ),
				r: circle.r * scale,
				// Those in the bottom half are named below.
				isNamedBelow: circle.y > top + height / 2,
			} ) ),
			passages: shown,
			dot,
			patch: Math.max( DOT_SPACE * scale * PATCH_SHARE, dot + 2 ),
		};
	}, [ size, placed, getRunName ] );

	const activePassage =
		layout && layout.passages.find( ( { start } ) => start === active );

	// A passage's patch or dots, which add or take off its middle verse.
	const renderPassage = ( { start, end, points }, className, radius ) => {
		const position = Math.floor( ( start + end - 1 ) / 2 );
		const reference = getReferenceAt( position );
		return (
			<a
				key={ start }
				href={
					isOnMap( position )
						? getSearchWithout( position )
						: getSearchWith( reference )
				}
				className={ classnames(
					styles.vennPassage,
					active === start && styles.active
				) }
				tabIndex={ -1 }
				onPointerEnter={ ( event ) =>
					event.pointerType === 'mouse' && setActive( start )
				}
				onPointerLeave={ ( event ) =>
					event.pointerType === 'mouse' && setActive( null )
				}
				onClick={ ( event ) => {
					// There's no hovering on a touch screen, so the first tap
					// names it.
					if ( active !== start ) {
						event.preventDefault();
						setActive( start );
					} else {
						onGo( event );
					}
				} }
			>
				<title>
					{ `${
						isOnMap( position ) ? 'Remove' : 'Add'
					} ${ getVerseName( reference ) } ${
						isOnMap( position ) ? 'from' : 'to'
					} the map` }
				</title>
				{ points.map( ( point ) => (
					<circle
						key={ point.position }
						className={ className }
						cx={ point.x }
						cy={ point.y }
						r={ radius }
					/>
				) ) }
			</a>
		);
	};

	return (
		<svg ref={ svgRef } className={ styles.arcs } aria-hidden="true">
			{ layout && (
				<>
					{ layout.circles.map( ( { x, y, r }, index ) => (
						<circle
							key={ sets[ index ].id }
							className={ styles.vennCircle }
							style={ { '--link': sets[ index ].color } }
							cx={ x }
							cy={ y }
							r={ r }
						/>
					) ) }
					{ /* All the patches, then all the dots over them, so a dot
					is always its own passage's to hover or click. */ }
					{ layout.passages.map( ( passage ) =>
						renderPassage( passage, styles.patch, layout.patch )
					) }
					{ layout.passages.map( ( passage ) =>
						renderPassage( passage, styles.dot, layout.dot )
					) }
					{ /* Each circle's name, over the dots: above it, or below
					it in the bottom half. */ }
					{ layout.circles.map(
						( { x, y, r, isNamedBelow }, index ) => (
							<text
								key={ sets[ index ].id }
								className={ styles.vennName }
								x={ x }
								y={
									isNamedBelow
										? y + r + NAME_BELOW
										: y - r - NAME_ABOVE
								}
								textAnchor="middle"
							>
								{ sets[ index ].name }
							</text>
						)
					) }
					{ activePassage && (
						<text
							className={ classnames(
								styles.vennPassageName,
								styles.active
							) }
							x={ activePassage.x }
							y={ activePassage.y }
							textAnchor="middle"
						>
							{ activePassage.name }
							{ isOnMap(
								Math.floor(
									( activePassage.start +
										activePassage.end -
										1 ) /
										2
								)
							) && ' ✓' }
						</text>
					) }
				</>
			) }
		</svg>
	);
}

VennDiagram.propTypes = {
	// { id, name, color, positions } for each open word.
	sets: PropTypes.array.isRequired,
	// Gives the passages among some verses: { start, end }. The same function
	// each time, so the diagram isn't laid out again.
	getRuns: PropTypes.func.isRequired,
	// Names a passage, such as John 3:14–18.
	getRunName: PropTypes.func.isRequired,
	// Whether a verse is open.
	isOnMap: PropTypes.func.isRequired,
	// The address of the page with a verse added.
	getSearchWith: PropTypes.func.isRequired,
	// The address of the page with a verse taken off.
	getSearchWithout: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
