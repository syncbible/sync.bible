// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo } from 'react';

// Internal
import { getBooks, MARGIN } from './layout.js';
import styles from './styles.module.scss';

const LABEL_GAP = 16;
const BAND_HEIGHT = 10;

/** The line of every book in the Bible, with the names of those linked. */
export default function Books( { scale, width, positions, own } ) {
	const { line, toX } = scale;
	const { books, labels } = useMemo(
		() =>
			getBooks(
				positions,
				own,
				( place ) => toX( place ) - MARGIN,
				Math.max( width - MARGIN * 2, 0 ),
				LABEL_GAP
			),
		[ toX, width, positions, own ]
	);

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
					x={ toX( book.start ) }
					y={ line }
					width={ toX( book.end ) - toX( book.start ) }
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
	// Where the verses on the map are.
	own: PropTypes.arrayOf( PropTypes.number ),
};
