// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo, useRef } from 'react';

// Internal
import { getVerseName } from '../lib/cross-reference-map.js';
import { getMapSearch } from '../lib/cross-reference-map-address.js';
import Books from './books.jsx';
import { BOOKS, getScale, useSize } from './layout.js';
import styles from './styles.module.scss';

// Room above the arcs for the name of the one that's hovered.
const TOP = 32;
// So that links within a chapter still stand up from the line.
const MIN_RISE = 14;
// Half the widest name, to keep it within the page.
const NAME_SPACE = 90;

/** A verse's links, as arcs over a line of every verse in the Bible. */
export default function Arcs( {
	links,
	position,
	versions,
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
		const scale = getScale( size, TOP + MIN_RISE );
		const { line, toX } = scale;
		const from = toX( position + 0.5 );
		const furthest = Math.max(
			...links.map( ( link ) => Math.abs( link.position - position ) )
		);

		const arcs = links.map( ( link ) => {
			const to = toX( link.position + 0.5 );
			const share = Math.abs( link.position - position ) / furthest;
			const rise = Math.max( share * ( line - TOP ), MIN_RISE );
			const radius = Math.abs( to - from ) / 2;
			return {
				...link,
				to,
				isNew: BOOKS.find( ( { end } ) => link.position < end ).isNew,
				top: line - rise,
				middle: ( from + to ) / 2,
				path: `M${ from },${ line } A${ radius },${ rise } 0 0 ${
					to > from ? 1 : 0
				} ${ to },${ line }`,
			};
		} );

		return {
			arcs,
			scale,
			from,
			positions: links.map( ( link ) => link.position ),
		};
	}, [ size, links, position ] );

	const activeArc = layout?.arcs.find( ( { id } ) => id === active );
	const isFaded = Boolean( activeArc );

	const renderArc = ( arc ) => (
		<a
			key={ arc.id }
			href={ getMapSearch( arc.reference, versions ) }
			className={ classnames(
				styles.arc,
				arc.isNew ? styles.new : styles.old,
				isFaded && arc.id !== active && styles.faded
			) }
			// The list below has the same links for the keyboard.
			tabIndex={ -1 }
			onPointerEnter={ ( event ) =>
				event.pointerType === 'mouse' && setActive( arc.id )
			}
			onPointerLeave={ ( event ) =>
				event.pointerType === 'mouse' && setActive( null )
			}
			onClick={ ( event ) => {
				// There's no hovering on a touch screen, so the first tap
				// names it.
				if ( active !== arc.id ) {
					event.preventDefault();
					setActive( arc.id );
				} else {
					onGo( event );
				}
			} }
		>
			<path className={ styles.target } d={ arc.path } />
			<path className={ styles.line } d={ arc.path } />
			<circle cx={ arc.to } cy={ layout.scale.line } r={ 4 } />
		</a>
	);

	return (
		<svg ref={ svgRef } className={ styles.arcs } aria-hidden="true">
			{ layout && (
				<>
					<Books
						scale={ layout.scale }
						width={ size.width }
						positions={ layout.positions }
						own={ position }
					/>
					{ layout.arcs.map( renderArc ) }
					<circle
						className={ styles.own }
						cx={ layout.from }
						cy={ layout.scale.line }
						r={ 6 }
					/>
					{ activeArc && (
						<text
							className={ styles.name }
							x={ Math.max(
								NAME_SPACE,
								Math.min(
									activeArc.middle,
									size.width - NAME_SPACE
								)
							) }
							y={ activeArc.top - 10 }
							textAnchor="middle"
						>
							{ getVerseName( activeArc.reference ) }
						</text>
					) }
				</>
			) }
		</svg>
	);
}

Arcs.propTypes = {
	links: PropTypes.array.isRequired,
	position: PropTypes.number.isRequired,
	versions: PropTypes.arrayOf( PropTypes.string ).isRequired,
	active: PropTypes.string,
	setActive: PropTypes.func.isRequired,
	// Called with the click on a link to another verse's map.
	onGo: PropTypes.func.isRequired,
};
