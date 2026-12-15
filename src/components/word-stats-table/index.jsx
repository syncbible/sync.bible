// External
import React from 'react';
import classnames from 'classnames';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { selectWord } from '../../actions';
import { createSortFunctions, getSortFunction } from './word-stats-utils';
import stripPointing from '../../lib/strip-pointing.js';
import activateOnKey from '../../lib/activate-on-key';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

const WordStatsTable = ( { common, sort, setSort } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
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

	const getSortProps = ( column ) => {
		const toggleSort = () =>
			sort === column + 'Desc'
				? setSort( column + 'Asc' )
				: setSort( column + 'Desc' );
		return {
			onClick: toggleSort,
			onKeyDown: activateOnKey( toggleSort ),
			tabIndex: 0,
		};
	};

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
						tabIndex={ 0 }
						onFocus={ () => {
							window.updateAppComponent(
								'highlightedWord',
								lemma
							);
						} }
						onKeyDown={ activateOnKey( () =>
							dispatch(
								selectWord( { lemma, version: 'original' } )
							)
						) }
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
					<th className={ styles.sort } { ...getSortProps( 'word' ) }>
						{ t( 'Word' ) }
						{ sort === 'wordAsc' ? '\u00A0↓' : '' }
						{ sort === 'wordDesc' ? '\u00A0↑' : '' }
					</th>
					<th className={ styles.sort } { ...getSortProps( 'uses' ) }>
						{ t( 'Uses' ) }
						{ sort === 'usesAsc' ? '\u00A0↓' : '' }
						{ sort === 'usesDesc' ? '\u00A0↑' : '' }
					</th>
					<th
						className={ styles.sort }
						{ ...getSortProps( 'total' ) }
					>
						{ t( 'Total' ) }
						{ sort === 'totalAsc' ? '\u00A0↓' : '' }
						{ sort === 'totalDesc' ? '\u00A0↑' : '' }
					</th>
					<th
						className={ styles.sort }
						{ ...getSortProps( 'significance' ) }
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
