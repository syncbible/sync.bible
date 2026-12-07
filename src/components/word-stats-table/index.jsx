// External
import React from 'react';
import classnames from 'classnames';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { selectWord } from '../../actions';
import { createSortFunctions, getSortFunction } from './word-stats-utils';
import stripPointing from '../../lib/strip-pointing.js';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';
import { useDataFiles } from '../../hooks/use-data-files';

const WordStatsTable = ( { common, sort, setSort } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	useDataFiles( [ 'strongsDictionary' ] );
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	if ( ! common || Object.keys( common ).length === 0 ) {
		return null;
	}

	// Wait for strongsObjectWithFamilies to load
	if ( ! strongsObjectWithFamilies ) {
		return null;
	}

	const sortFunctions = createSortFunctions(
		common,
		strongsObjectWithFamilies,
		strongsDictionary
	);
	const sortFunction = getSortFunction( sort, sortFunctions );

	const commonWords = Object.keys( common )
		.sort( sortFunction )
		.map( ( lemma ) => {
			const count = strongsObjectWithFamilies[ lemma ]?.count || 1;
			const significance = ( common[ lemma ] / count ).toFixed( 2 );
			return (
				<React.Fragment key={ lemma }>
					<tr
						key={ `${ lemma }-word` }
						className={ classnames( lemma, styles.wordRow ) }
						onMouseEnter={ () => {
							window.updateAppComponent(
								'highlightedWord',
								lemma
							);
						} }
						onClick={ () =>
							dispatch(
								selectWord( { lemma, version: 'original' } )
							)
						}
					>
						<td colSpan="4">
							{ strongsDictionary?.[ lemma ]?.lemma &&
								stripPointing(
									strongsDictionary[ lemma ].lemma
								) }
						</td>
					</tr>
					<tr
						key={ lemma }
						className={ classnames( lemma, styles.row ) }
						onMouseEnter={ () => {
							window.updateAppComponent(
								'highlightedWord',
								lemma
							);
						} }
						onClick={ () =>
							dispatch(
								selectWord( { lemma, version: 'original' } )
							)
						}
					>
						<td title={ strongsDictionary?.[ lemma ]?.xlit || '' }>
							{ lemma }
						</td>
						<td>{ common[ lemma ] }</td>
						<td>{ count }</td>
						<td>{ significance }</td>
					</tr>
				</React.Fragment>
			);
		} );

	return (
		<table className={ styles.wordStatsTable }>
			<thead>
				<tr>
					<th
						className={ styles.sort }
						onClick={ () =>
							sort === 'wordDesc'
								? setSort( 'wordAsc' )
								: setSort( 'wordDesc' )
						}
					>
						{ t( 'Word' ) }
						{ sort === 'wordAsc' ? '\u00A0↓' : '' }
						{ sort === 'wordDesc' ? '\u00A0↑' : '' }
					</th>
					<th
						className={ styles.sort }
						onClick={ () =>
							sort === 'usesDesc'
								? setSort( 'usesAsc' )
								: setSort( 'usesDesc' )
						}
					>
						{ t( 'Uses' ) }
						{ sort === 'usesAsc' ? '\u00A0↓' : '' }
						{ sort === 'usesDesc' ? '\u00A0↑' : '' }
					</th>
					<th
						className={ styles.sort }
						onClick={ () =>
							sort === 'totalDesc'
								? setSort( 'totalAsc' )
								: setSort( 'totalDesc' )
						}
					>
						{ t( 'Total' ) }
						{ sort === 'totalAsc' ? '\u00A0↓' : '' }
						{ sort === 'totalDesc' ? '\u00A0↑' : '' }
					</th>
					<th
						className={ styles.sort }
						onClick={ () =>
							sort === 'significanceDesc'
								? setSort( 'significanceAsc' )
								: setSort( 'significanceDesc' )
						}
						title={ t( 'Significance (Uses / Total)' ) }
					>
						{ t( 'Sig.' ) }
						{ sort === 'significanceAsc' ? '\u00A0↓' : '' }
						{ sort === 'significanceDesc' ? '\u00A0↑' : '' }
					</th>
				</tr>
			</thead>
			<tbody>{ commonWords }</tbody>
		</table>
	);
};

WordStatsTable.propTypes = {
	common: PropTypes.object,
	sort: PropTypes.string.isRequired,
	setSort: PropTypes.func.isRequired,
};

export default WordStatsTable;
