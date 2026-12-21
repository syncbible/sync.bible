// External
import React, { useCallback } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';

// Internal
import { settingsChange } from '../../actions';
import VersionSelect from '../version-select';
import { useTranslate } from '../../lib/i18n';
import styles from './styles.module.scss';

// The darkMode setting is null when following the system colour scheme.
const appearanceToDarkMode = { system: null, light: false, dark: true };
const darkModeToAppearance = ( darkMode ) => {
	if ( darkMode === true ) {
		return 'dark';
	}
	if ( darkMode === false ) {
		return 'light';
	}
	return 'system';
};

const SettingsTray = () => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const {
		fontFamily,
		fontSize,
		highlightWordsWith,
		combineReferences,
		targetColumn,
		expandedSearchResults,
		darkMode,
		compareMode,
		highlightSearchResults,
		interfaceLanguage,
		referenceCount,
	} = useSelector( ( state ) => {
		return {
			fontFamily: state.settings.fontFamily,
			fontSize: state.settings.fontSize,
			highlightWordsWith: state.settings.highlightWordsWith,
			combineReferences: state.settings.combineReferences,
			targetColumn: state.settings.targetColumn,
			expandedSearchResults: state.settings.expandedSearchResults,
			darkMode: state.settings.darkMode,
			compareMode: state.settings.compareMode,
			highlightSearchResults: state.settings.highlightSearchResults,
			interfaceLanguage: state.settings.interfaceLanguage,
			referenceCount: state.reference.length,
		};
	}, shallowEqual );

	const targetReferenceArray = [ ...Array( referenceCount ).keys() ];

	const changeSetting = useCallback(
		( event ) => {
			dispatch( settingsChange( event.target.name, event.target.value ) );
			event.target.blur();
		},
		[ dispatch ]
	);

	const changeAppearance = ( event ) => {
		dispatch(
			settingsChange(
				'darkMode',
				appearanceToDarkMode[ event.target.value ] ?? null
			)
		);
		event.target.blur();
	};

	const changeCheckboxSetting = ( event ) => {
		dispatch( settingsChange( event.target.name, event.target.checked ) );
		event.target.blur();
	};

	const clear = () => {
		indexedDB.deleteDatabase( 'syncbible' );
		window.location.href = '/';
	};

	return (
		<div id="settingsPanel" className={ styles.helpPanel }>
			<div className="content">
				<div className="content-padding">
					<form>
						<ul>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Fonts:' ) }</label>
								<select
									value={ fontFamily }
									name="fontFamily"
									onChange={ changeSetting }
								>
									<option value='-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen-Sans", "Ubuntu", "Cantarell", "Helvetica Neue", Arial, Helvetica, sans-serif !important;'>
										{ t( 'System' ) }
									</option>
									<option value="'Bookman Old Style' !important">
										Bookman
									</option>
									<option value="'Courier New', Courier !important">
										Courier
									</option>
									<option value="Georgia !important">
										Georgia
									</option>
									<option value="'Lucida Sans Unicode', 'Lucida Grande' !important">
										Lucida
									</option>
									<option value="'Times New Roman', Times !important">
										Times
									</option>
									<option value="Verdana, Geneva !important">
										Verdana
									</option>
								</select>
							</li>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Font size:' ) }</label>
								<select
									value={ fontSize }
									name="fontSize"
									onChange={ changeSetting }
								>
									<option value="80%">80%</option>
									<option value="90%">90%</option>
									<option value="100%">100%</option>
									<option value="110%">110%</option>
									<option value="120%">120%</option>
									<option value="130%">130%</option>
									<option value="140%">140%</option>
									<option value="150%">150%</option>
									<option value="160%">160%</option>
									<option value="170%">170%</option>
									<option value="180%">180%</option>
									<option value="190%">190%</option>
									<option value="200%">200%</option>
								</select>
							</li>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Highlight words with:' ) }</label>
								<select
									value={ highlightWordsWith }
									id="highlightWordsWith"
									name="highlightWordsWith"
									onChange={ changeSetting }
								>
									<option value="same">
										{ t( 'Same Strongs num' ) }
									</option>
									<option value="family">
										{ t( 'Same family' ) }
									</option>
								</select>
							</li>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Combine references:' ) }</label>
								<select
									value={ combineReferences ?? 'overlap' }
									id="combineReferences"
									name="combineReferences"
									onChange={ changeSetting }
								>
									<option value="overlap">
										{ t( 'In more than one panel' ) }
									</option>
									<option value="all">{ t( 'All' ) }</option>
								</select>
							</li>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Target column:' ) }</label>
								<select
									value={ targetColumn }
									id="targetColumn"
									name="targetColumn"
									onChange={ changeSetting }
								>
									{ targetReferenceArray.map(
										( singleReference, key ) => {
											return (
												<option
													value={ key }
													key={ key }
												>
													{ key + 1 }
												</option>
											);
										}
									) }
								</select>
							</li>

							<li className={ styles.settingsLi }>
								<label>
									<input
										type="checkbox"
										name="expandedSearchResults"
										checked={ expandedSearchResults }
										onChange={ changeCheckboxSetting }
									/>{ ' ' }
									{ t( 'Show expanded search results' ) }
								</label>
							</li>
							<li className={ styles.settingsLi }>
								<label htmlFor="appearance">
									{ t( 'Appearance:' ) }
								</label>
								<select
									value={ darkModeToAppearance( darkMode ) }
									id="appearance"
									name="appearance"
									onChange={ changeAppearance }
								>
									<option value="system">
										{ t( 'Use system setting' ) }
									</option>
									<option value="light">
										{ t( 'Light' ) }
									</option>
									<option value="dark">
										{ t( 'Dark' ) }
									</option>
								</select>
							</li>
							<li className={ styles.settingsLi }>
								<label>
									<input
										type="checkbox"
										name="compareMode"
										checked={ compareMode }
										onChange={ changeCheckboxSetting }
									/>{ ' ' }
									{ t( 'Compare Mode' ) }
								</label>
							</li>
							<li className={ styles.settingsLi }>
								<label>
									<input
										type="checkbox"
										name="highlightSearchResults"
										checked={ highlightSearchResults }
										onChange={ changeCheckboxSetting }
									/>{ ' ' }
									{ t(
										'Highlight all words in a verse when hovering the search results'
									) }
								</label>
							</li>
							<li className={ styles.settingsLi }>
								<label>{ t( 'Interface language:' ) }</label>
								<VersionSelect
									value={ interfaceLanguage }
									name="interfaceLanguage"
									onChange={ changeSetting }
								/>
							</li>
						</ul>
					</form>
					<p>
						<a href="#" onClick={ clear }>
							{ t( 'Clear settings and start over' ) }
						</a>
					</p>
				</div>
			</div>
		</div>
	);
};

export default React.memo( SettingsTray );
