// External
import PropTypes from 'prop-types';
import { Fragment, useMemo } from 'react';

// Internal
import { getReferenceAt, getVerseName } from '../lib/cross-reference-map.js';
import { getVennGrid } from '../lib/venn.js';
import styles from './styles.module.scss';

// How far each band is inside the one before, so their edges don't hide each
// other.
const BAND_STEP = 4;

/**
 * A Venn diagram of the open words as a grid, so the names of the verses can be
 * read: each word is a band of columns or rows in its colour, and each way the
 * words meet is a cell where their bands cross, listing its verses.
 */
export default function VennDiagram( {
	sets,
	isOnMap,
	getSearchWith,
	getSearchWithout,
	onGo,
} ) {
	const grid = useMemo( () => getVennGrid( sets ), [ sets ] );
	const across = sets.filter( ( set, index ) => index % 2 === 0 );
	const down = sets.filter( ( set, index ) => index % 2 === 1 );
	// Before the cells, a row for each word across's name and a column for
	// each word down's.
	const firstColumn = down.length + 1;
	const firstRow = across.length + 1;

	// Wider columns for more verses, but not so much the others get lost.
	const getWeight = ( column ) =>
		Math.sqrt(
			grid.cells
				.filter( ( cell ) => cell.column === column )
				.reduce(
					( most, cell ) => Math.max( most, cell.positions.length ),
					1
				)
		);

	return (
		<div className={ styles.vennScroll }>
			<div
				className={ styles.venn }
				style={ {
					gridTemplateColumns: [
						...down.map( () => 'auto' ),
						...grid.columns.map(
							( way, column ) =>
								`minmax(10em, ${ getWeight( column ) }fr)`
						),
					].join( ' ' ),
					gridTemplateRows: [
						...across.map( () => 'auto' ),
						...grid.rows.map( () => 'auto' ),
					].join( ' ' ),
				} }
			>
				{ grid.bands.map( ( band, index ) => {
					const { name, color } = sets[ band.set ];
					const isAcross = band.set % 2 === 0;
					// Its place among the words across or down, for the row
					// or column its name is in.
					const place = Math.floor( band.set / 2 );
					const columns = `${ firstColumn + band.columns[ 0 ] } / ${
						firstColumn + band.columns[ 1 ]
					}`;
					const rows = `${ firstRow + band.rows[ 0 ] } / ${
						firstRow + band.rows[ 1 ]
					}`;
					return (
						<Fragment key={ `${ band.set }-${ index }` }>
							{ /* From its name to the last of its cells. */ }
							<div
								className={ styles.vennBand }
								style={ {
									'--link': color,
									'--inset': `${ place * BAND_STEP }px`,
									gridColumn: isAcross
										? columns
										: `${ place + 1 } / ${
												firstColumn + band.columns[ 1 ]
										  }`,
									gridRow: isAcross
										? `${ place + 1 } / ${
												firstRow + band.rows[ 1 ]
										  }`
										: rows,
								} }
							/>
							<span
								className={ styles.vennName }
								style={ {
									gridColumn: isAcross
										? columns
										: `${ place + 1 }`,
									gridRow: isAcross ? `${ place + 1 }` : rows,
								} }
							>
								{ name }
							</span>
						</Fragment>
					);
				} ) }
				{ grid.cells.map(
					( { column, row, sets: inSets, positions } ) => (
						<section
							key={ inSets.join( ',' ) }
							className={ styles.vennCell }
							style={ {
								gridColumn: firstColumn + column,
								gridRow: firstRow + row,
							} }
							aria-label={ inSets
								.map( ( index ) => sets[ index ].name )
								.join( ' and ' ) }
						>
							<h2>
								{ positions.length.toLocaleString( 'en' ) }{ ' ' }
								{ positions.length === 1 ? 'verse' : 'verses' }
							</h2>
							<ul>
								{ positions.map( ( position ) => (
									<li key={ position }>
										<a
											href={
												isOnMap( position )
													? getSearchWithout(
															position
													  )
													: getSearchWith(
															getReferenceAt(
																position
															)
													  )
											}
											title={
												isOnMap( position )
													? 'Remove from the map'
													: 'Add to the map'
											}
											onClick={ onGo }
										>
											{ getVerseName(
												getReferenceAt( position )
											) }
											{ isOnMap( position ) && ' ✓' }
										</a>
									</li>
								) ) }
							</ul>
						</section>
					)
				) }
			</div>
		</div>
	);
}

VennDiagram.propTypes = {
	// { id, name, color, positions } for each open word.
	sets: PropTypes.array.isRequired,
	// Whether a verse is open.
	isOnMap: PropTypes.func.isRequired,
	// The address of the page with a verse added.
	getSearchWith: PropTypes.func.isRequired,
	// The address of the page with a verse taken off.
	getSearchWithout: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
