// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo } from 'react';

// Internal
import { getAngle, getPoint } from '../lib/circle.js';
import { getBooks } from './layout.js';
import styles from './styles.module.scss';

const BAND_WIDTH = 10;
// From the circle to the names, with room for a line to each.
const LABEL_DISTANCE = 28;
const LABEL_GAP = 16;
const SMALL_LABEL_GAP = 12;
// Any further and the line to a name would cut across the circle.
const LABEL_REACH = 70;
const SMALL_LABEL_REACH = 35;

/** A circle of every book in the Bible, with the names of those linked. */
export default function CircleBooks( { circle, positions, own } ) {
	const { books, labels } = useMemo( () => {
		const labelRadius = circle.radius + LABEL_DISTANCE;
		return getBooks(
			positions,
			own,
			( place ) => getAngle( place ) * labelRadius,
			Math.PI * 2 * labelRadius,
			circle.isSmall ? SMALL_LABEL_GAP : LABEL_GAP,
			circle.isSmall ? SMALL_LABEL_REACH : LABEL_REACH
		);
	}, [ circle, positions, own ] );

	const at = ( angle, outside ) => {
		const { x, y } = getPoint( circle, angle, outside );
		return `${ x },${ y }`;
	};

	const getBandPath = ( { start, end } ) => {
		const first = getAngle( start );
		const last = getAngle( end );
		const inner = circle.radius;
		const outer = inner + BAND_WIDTH;
		return `M${ at( first, 0 ) } A${ inner },${ inner } 0 0 1 ${ at(
			last,
			0
		) } L${ at( last, BAND_WIDTH ) } A${ outer },${ outer } 0 0 0 ${ at(
			first,
			BAND_WIDTH
		) } Z`;
	};

	return (
		<>
			{ books.map( ( book, index ) => (
				<path
					key={ book.book }
					className={ classnames(
						styles.book,
						index % 2 && styles.alternate,
						book.isOwn && styles.ownBook
					) }
					d={ getBandPath( book ) }
				>
					<title>{ book.book }</title>
				</path>
			) ) }
			{ labels.map( ( label ) => {
				const labelRadius = circle.radius + LABEL_DISTANCE;
				const angle = label.labelX / labelRadius;
				const { x, y } = getPoint( circle, angle, LABEL_DISTANCE );
				// Names on the left are turned round, to not be upside down.
				const isLeft = angle > Math.PI;
				const turn = ( angle * 180 ) / Math.PI + ( isLeft ? 90 : -90 );
				return (
					<g
						key={ label.book }
						className={ classnames(
							styles.label,
							circle.isSmall && styles.smallLabel,
							label.isOwn && styles.ownLabel
						) }
					>
						<path
							d={ `M${ at(
								label.x / labelRadius,
								BAND_WIDTH + 2
							) } L${ at( angle, LABEL_DISTANCE - 4 ) }` }
						/>
						<text
							transform={ `translate(${ x },${ y }) rotate(${ turn })` }
							textAnchor={ isLeft ? 'end' : 'start' }
							dominantBaseline="central"
						>
							{ label.book.replace( ' of John', '' ) }
							{ label.links > 0 &&
								! circle.isSmall &&
								` (${ label.links })` }
						</text>
					</g>
				);
			} ) }
		</>
	);
}

CircleBooks.propTypes = {
	// { x, y, radius, isSmall }.
	circle: PropTypes.object.isRequired,
	// Where each link goes, to count them by book.
	positions: PropTypes.arrayOf( PropTypes.number ),
	// Where the verses on the map are.
	own: PropTypes.arrayOf( PropTypes.number ),
};
