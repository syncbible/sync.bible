// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo } from 'react';

// Internal
import { chooseLabels } from '../lib/cross-reference-map.js';
import { BOOKS, MARGIN } from './layout.js';
import styles from './styles.module.scss';

const LABEL_GAP = 16;
const BAND_HEIGHT = 10;

/** The line of every book in the Bible, with the names of those linked. */
export default function Books( { scale, width, positions, own } ) {
	const { line, toX } = scale;
	const { books, labels } = useMemo( () => {
		const spans = BOOKS.map( ( span ) => {
			const isWithin = ( position ) =>
				position >= span.start && position < span.end;
			return {
				...span,
				x: toX( span.start ),
				width: toX( span.end ) - toX( span.start ),
				links: positions?.filter( isWithin ).length,
				isOwn: own !== undefined && isWithin( own ),
			};
		} );
		return {
			books: spans,
			labels: chooseLabels(
				spans
					.filter(
						( { links, isOwn } ) => ! positions || links || isOwn
					)
					.map( ( book ) => ( {
						...book,
						x: book.x + book.width / 2 - MARGIN,
						// The verse's own book always has a label. Without
						// links to count, the longest books come first.
						count: book.isOwn
							? Infinity
							: ( book.links ?? book.end - book.start ),
					} ) ),
				Math.max( width - MARGIN * 2, 0 ),
				LABEL_GAP
			),
		};
	}, [ toX, width, positions, own ] );

	return (
		<>
			{ books.map( ( book, index ) => (
				<rect
					key={ book.book }
					className={ classnames(
						styles.book,
						index % 2 && styles.alternate,
						book.isOwn && styles.ownBook
					) }
					x={ book.x }
					y={ line }
					width={ book.width }
					height={ BAND_HEIGHT }
				>
					<title>{ book.book }</title>
				</rect>
			) ) }
			{ labels.map( ( label ) => {
				const x = label.labelX + MARGIN;
				const top = line + BAND_HEIGHT;
				return (
					<g
						key={ label.book }
						className={ classnames(
							styles.label,
							label.isOwn && styles.ownLabel
						) }
					>
						<path
							d={ `M${ label.x + MARGIN },${ top + 2 } L${ x },${
								top + 18
							}` }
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
		</>
	);
}

Books.propTypes = {
	scale: PropTypes.object.isRequired,
	width: PropTypes.number.isRequired,
	// Where each link goes, to count them by book.
	positions: PropTypes.arrayOf( PropTypes.number ),
	own: PropTypes.number,
};
