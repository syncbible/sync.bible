// External
import React, { useCallback, useEffect, useRef } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import {
	addSearch,
	closeAdvancedSearch,
	openAdvancedSearch,
	activateSearchSelect,
	updateSearchForm,
	clearSearch,
	fetchData,
	selectWord,
} from '../../actions';
import PickerSvg from '../svg/picker';
import VersionSelect from '../version-select';
import activateOnKey from '../../lib/activate-on-key';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

const isSimpleLemmaSearch = ( { lemma, word, morph, clusivity, range } ) => {
	return (
		lemma &&
		lemma.indexOf( ' ' ) < 1 &&
		! word &&
		! morph &&
		clusivity === 'exclusive' &&
		range === 'verse'
	);
};

const SearchForm = ( { isActive } ) => {
	const searchAdvanced = useSelector( ( state ) => state.searchAdvanced );
	// TODO - get the actual form details, not an object.
	const searchForm = useSelector(
		( state ) => state.searchForm,
		shallowEqual
	);
	const versionHasLoaded = useSelector( ( state ) => {
		const version = state.searchForm.version;
		if ( version && state.data[ version ] ) {
			return Object.keys( state.data[ version ] ).length > 0;
		}
		return false;
	} );

	const dispatch = useDispatch();
	javascripture.reactHelpers.dispatch = dispatch;
	const t = useTranslate();

	const submit = ( event ) => {
		event.preventDefault();
		const terms = searchForm;
		if ( isSimpleLemmaSearch( terms ) ) {
			dispatch( selectWord( terms ) );
		} else {
			dispatch( addSearch( terms, 'search' ) );
		}
		//dispatch( clearSearchForm() );
	};
	const reset = ( event ) => {
		event.preventDefault();
		dispatch( clearSearch() );
	};

	const isSubmitButtonDisabled = ! versionHasLoaded;

	const searchButtonText = () => {
		if ( isSubmitButtonDisabled ) {
			return t( 'Loading {version}...', { version: searchForm.version } );
		}

		return t( 'Search' );
	};
	const showAdvanced = () => {
		if ( searchAdvanced ) {
			dispatch( closeAdvancedSearch() );
		} else {
			dispatch( openAdvancedSearch() );
		}
	};
	const toggle = ( event ) => {
		dispatch( updateSearchForm( event.target.name, event.target.checked ) );
	};
	const change = useCallback(
		( event ) => {
			dispatch(
				updateSearchForm( event.target.name, event.target.value )
			);
		},
		[ dispatch ]
	);

	const selectChange = useCallback(
		( event ) => {
			dispatch(
				updateSearchForm( event.target.name, event.target.value )
			);
			dispatch( fetchData( event.target.value ) );
		},
		[ dispatch ]
	);
	const pickerButton = ( mode ) => {
		return (
			<button
				className={ styles.pickerButton }
				type="button"
				onClick={ () => dispatch( activateSearchSelect( mode ) ) }
				title={ t(
					'Use this to select the term you want to search for.'
				) }
			>
				<PickerSvg />
			</button>
		);
	};

	const textInput = useRef( null );
	useEffect( () => {
		textInput.current?.focus();
	}, [ isActive ] );

	// Fetch data for selected version if not already loaded
	useEffect( () => {
		if ( searchForm.version && ! versionHasLoaded ) {
			dispatch( fetchData( searchForm.version ) );
		}
	}, [ searchForm.version, versionHasLoaded, dispatch ] );

	return (
		<div className={ styles.search }>
			<form onSubmit={ submit }>
				<fieldset>
					<label htmlFor="word" className="has-placeholder">
						{ t( 'Word' ) }
					</label>
					<input
						className={ styles.hasPicker }
						type="text"
						name="word"
						placeholder={ t( 'Word' ) }
						onChange={ change }
						value={ searchForm.word }
						ref={ textInput }
					/>
					{ pickerButton( 'word' ) }
				</fieldset>
				{ searchAdvanced && (
					<div style={ { overflow: 'hidden' } }>
						<fieldset>
							<label htmlFor="lemma" className="has-placeholder">
								{ t( 'Strongs number' ) }
							</label>
							<input
								className={ styles.hasPicker }
								type="text"
								name="lemma"
								placeholder={ t( 'Strongs number' ) }
								onChange={ change }
								value={ searchForm.lemma }
							/>
							{ pickerButton( 'lemma' ) }
						</fieldset>
						<fieldset>
							<label htmlFor="morph" className="has-placeholder">
								{ t( 'Morphology' ) }
							</label>
							<input
								className={ styles.hasPicker }
								type="text"
								name="morph"
								placeholder={ t( 'Morphology' ) }
								onChange={ change }
								value={ searchForm.morph }
							/>
							{ pickerButton( 'morph' ) }
						</fieldset>
						<fieldset>
							<label htmlFor="version">
								{ t( 'Version:' ) }{ ' ' }
							</label>
							<VersionSelect
								name="version"
								onChange={ selectChange }
								value={ searchForm.version }
							/>
						</fieldset>
						<fieldset className={ styles.clusivity }>
							<label htmlFor="clusivity">{ t( 'Find' ) }</label>{ ' ' }
							<select
								name="clusivity"
								onChange={ change }
								value={ searchForm.clusivity }
							>
								<option value="exclusive">
									{ t( 'all' ) }
								</option>
								<option value="inclusive">
									{ t( 'any' ) }
								</option>
							</select>{ ' ' }
							<label htmlFor="range">{ t( 'terms in a' ) }</label>{ ' ' }
							<select
								name="range"
								onChange={ change }
								value={ searchForm.range }
							>
								<option value="word">{ t( 'word' ) }</option>
								<option value="verse">{ t( 'verse' ) }</option>
								<option value="chapter">
									{ t( 'chapter' ) }
								</option>
							</select>
						</fieldset>
						<fieldset>
							<label>{ t( 'Match whole word?' ) }</label>{ ' ' }
							<input
								type="checkbox"
								name="strict"
								onChange={ toggle }
								checked={ !! searchForm.strict }
							/>
						</fieldset>
						<fieldset>
							<label htmlFor="phrase">
								{ t( 'Match whole phrase?' ) }
							</label>{ ' ' }
							<input
								type="checkbox"
								id="phrase"
								name="phrase"
								onChange={ toggle }
								checked={ !! searchForm.phrase }
							/>
						</fieldset>
					</div>
				) }
				<fieldset className={ styles.advanced }>
					<input
						type="reset"
						value={ t( 'Reset' ) }
						onClick={ reset }
					/>
					<a
						onClick={ showAdvanced }
						onKeyDown={ activateOnKey( showAdvanced ) }
						role="button"
						tabIndex={ 0 }
						aria-expanded={ !! searchAdvanced }
					>
						{ searchAdvanced
							? t( 'Hide advanced' )
							: t( 'Show advanced' ) }
					</a>
				</fieldset>
				<fieldset>
					<input
						type="submit"
						value={ searchButtonText() }
						disabled={ isSubmitButtonDisabled }
					/>
				</fieldset>
			</form>
		</div>
	);
};

SearchForm.propTypes = {
	isActive: PropTypes.bool.isRequired,
};

export default React.memo( SearchForm );
