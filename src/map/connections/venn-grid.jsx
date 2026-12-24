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
 * words meet is a cell where their bands cross, listing its verses, with
 * neighbouring ones together as passages.
 */
export default function VennGrid( {
	sets,
	renderCell,
	getRuns,
	getRunName,
	isOnMap,
	getSearchWith,
	getSearchWithout,
	onGo,
} ) {
	const grid = useMemo( () => getVennGrid( sets ), [ sets ] );

	// Each passage adds or takes off its middle verse.
	const renderPassages = ( runs ) => (
		<>
			<h2>
				{ runs.length.toLocaleString( 'en' ) }{ ' ' }
				{ runs.length === 1 ? 'passage' : 'passages' }
			</h2>
			<ul>
				{ runs.map( ( run ) => {
					const position = Math.floor(
						( run.start + run.end - 1 ) / 2
					);
					return (
						<li key={ run.start }>
							<a
								href={
									isOnMap( position )
										? getSearchWithout( position )
										: getSearchWith(
												getReferenceAt( position )
										  )
								}
								title={ `${
									isOnMap( position ) ? 'Remove' : 'Add'
								} ${ getVerseName(
									getReferenceAt( position )
								) } ${
									isOnMap( position ) ? 'from' : 'to'
								} the map` }
								onClick={ onGo }
							>
								{ getRunName( run ) }
								{ isOnMap( position ) && ' ✓' }
							</a>
						</li>
					);
				} ) }
			</ul>
		</>
	);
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
								`minmax(${
									renderCell ? 'min-content' : '10em'
								}, ${ getWeight( column ) }fr)`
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
								className={ styles.vennBandName }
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
							{ renderCell
								? renderCell( positions )
								: renderPassages( getRuns( positions ) ) }
						</section>
					)
				) }
			</div>
		</div>
	);
}

VennGrid.propTypes = {
	// { id, name, color, positions } for each open word, or verse.
	sets: PropTypes.array.isRequired,
	// Draws what's in a cell, by its positions, if they aren't of verses. The
	// rest is only for verses.
	renderCell: PropTypes.func,
	// Gives the runs of neighbouring verses among some: { start, end }.
	getRuns: PropTypes.func,
	// Names a run, such as John 3:14–18.
	getRunName: PropTypes.func,
	// Whether a verse is open.
	isOnMap: PropTypes.func,
	// The address of the page with a verse added.
	getSearchWith: PropTypes.func,
	// The address of the page with a verse taken off.
	getSearchWithout: PropTypes.func,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func,
};
