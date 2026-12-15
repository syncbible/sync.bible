// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	chooseLabels,
	getBookSpans,
	getPassageAddress,
	getVerseName,
	VERSE_COUNT,
} from '../lib/cross-reference-map.js';
import styles from './styles.module.scss';

const BOOKS = getBookSpans();
const MARGIN = 16;
// Room above the arcs for the name of the one that's hovered.
const TOP = 32;
// Room below the books for their names, which are on their side.
const LABEL_SPACE = 170;
const LABEL_GAP = 16;
const BAND_HEIGHT = 10;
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
} ) {
	const svgRef = useRef();
	const [ size, setSize ] = useState( null );

	useLayoutEffect( () => {
		const svg = svgRef.current;
		const measure = () =>
			setSize( { width: svg.clientWidth, height: svg.clientHeight } );
		measure();
		const observer = new ResizeObserver( measure );
		observer.observe( svg );
		return () => observer.disconnect();
	}, [] );

	const layout = useMemo( () => {
		if ( ! size ) {
			return null;
		}
		const width = Math.max( size.width - MARGIN * 2, 0 );
		const line = Math.max( size.height - LABEL_SPACE, TOP + MIN_RISE );
		const toX = ( place ) => MARGIN + ( place / VERSE_COUNT ) * width;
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

		const books = BOOKS.map( ( span ) => ( {
			...span,
			x: toX( span.start ),
			width: toX( span.end ) - toX( span.start ),
			count: links.filter(
				( link ) =>
					link.position >= span.start && link.position < span.end
			).length,
			isOwn: position >= span.start && position < span.end,
		} ) );
		const labels = chooseLabels(
			books
				.filter( ( { count, isOwn } ) => count || isOwn )
				.map( ( book ) => ( {
					...book,
					x: book.x + book.width / 2 - MARGIN,
					// The verse's own book always has a label.
					count: book.isOwn ? Infinity : book.count,
					links: book.count,
				} ) ),
			width,
			LABEL_GAP
		);
		return { arcs, books, labels, line, from };
	}, [ size, links, position ] );

	const activeArc = layout?.arcs.find( ( { id } ) => id === active );
	const isFaded = Boolean( activeArc );

	const renderArc = ( arc ) => (
		<a
			key={ arc.id }
			href={ getPassageAddress( arc.reference, versions ) }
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
				}
			} }
		>
			<path className={ styles.target } d={ arc.path } />
			<path className={ styles.line } d={ arc.path } />
			<circle cx={ arc.to } cy={ layout.line } r={ 4 } />
		</a>
	);

	return (
		<svg ref={ svgRef } className={ styles.arcs } aria-hidden="true">
			{ layout && (
				<>
					{ layout.books.map( ( book, index ) => (
						<rect
							key={ book.book }
							className={ classnames(
								styles.book,
								index % 2 && styles.alternate,
								book.isOwn && styles.ownBook
							) }
							x={ book.x }
							y={ layout.line }
							width={ book.width }
							height={ BAND_HEIGHT }
						>
							<title>{ book.book }</title>
						</rect>
					) ) }
					{ layout.labels.map( ( label ) => {
						const x = label.labelX + MARGIN;
						const top = layout.line + BAND_HEIGHT;
						return (
							<g
								key={ label.book }
								className={ classnames(
									styles.label,
									label.isOwn && styles.ownLabel
								) }
							>
								<path
									d={ `M${ label.x + MARGIN },${
										top + 2
									} L${ x },${ top + 18 }` }
								/>
								<text
									transform={ `translate(${ x },${
										top + 22
									}) rotate(-90)` }
									textAnchor="end"
									dominantBaseline="central"
								>
									{ label.book }
									{ label.links > 0 && ` (${ label.links })` }
								</text>
							</g>
						);
					} ) }
					{ layout.arcs.map( renderArc ) }
					<circle
						className={ styles.own }
						cx={ layout.from }
						cy={ layout.line }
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
};
