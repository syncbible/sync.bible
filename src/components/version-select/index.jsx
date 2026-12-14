// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useMemo } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';

// Internal
import bible from '../../data/bible.js';
import versionsByTongue from '../../lib/versions-by-tongue';
import styles from './styles.module.scss';
import {
	settingsChange,
	setTrayVisibilityFilter,
	removeColumn,
} from '../../actions/';
import { useTranslate } from '../../lib/i18n';

/** Component for selecting Bible versions with language grouping */
export default function VersionSelect( {
	name,
	value = 'default',
	onChange,
	large,
	compact,
	ariaLabel,
} ) {
	const dispatch = useDispatch();
	const t = useTranslate();
	const { availableVersions, interfaceLanguage, referenceCount } =
		useSelector(
			( state ) => ( {
				availableVersions: state.settings.versions,
				interfaceLanguage: state.settings.interfaceLanguage,
				referenceCount: state.reference?.length || 0,
			} ),
			// Only re-render when one of these changes, not on every store update.
			shallowEqual
		);

	// The list of versions only changes when the chosen versions do, so build
	// the options once rather than on every render.
	const versionGroups = useMemo(
		() =>
			Object.keys( bible.Data.tongues ).map( ( key ) => {
				const versionOption = versionsByTongue[ key ]
					.filter(
						( versionToFilter ) =>
							! interfaceLanguage ||
							availableVersions.indexOf( versionToFilter ) > -1
					)
					.map( ( version ) => {
						const versionData =
							bible.Data.supportedVersions[ version ];
						return (
							<option
								value={ version }
								key={ version }
								title={ versionData.name }
							>
								{ versionData.code } - { versionData.name }
								{ versionData.strongs ? ' *' : '' }
							</option>
						);
					} );
				return (
					versionOption.length > 0 && (
						<optgroup
							key={ 'optgroup' + key }
							label={ bible.Data.tongues[ key ] }
						>
							{ versionOption }
						</optgroup>
					)
				);
			} ),
		[ availableVersions, interfaceLanguage ]
	);
	const classes = classnames(
		styles.sidebarSelect,
		large ? styles.large : styles.small,
		compact && styles.compactSelect
	);
	const selected = bible.Data.supportedVersions[ value ];

	const select = (
		<select
			dir="ltr" // Even for RTL languages, this select works LTR
			className={ classes }
			name={ name }
			value={ value }
			title={ compact ? selected?.name : undefined }
			aria-label={ ariaLabel }
			onChange={ ( event ) => {
				if (
					typeof window !== 'undefined' &&
					typeof window.gtag !== 'undefined'
				) {
					window.gtag( 'event', 'select_content', {
						content_type: 'version',
						item_id: value,
					} );
				}

				if ( event.target.value === 'more' ) {
					// open more
					dispatch( settingsChange( 'compareMode', true ) );
					dispatch( setTrayVisibilityFilter( 'versions' ) );
				} else if ( event.target.value === 'delete-column' ) {
					// Delete this column
					dispatch( removeColumn( parseInt( name ) ) );
				} else {
					onChange( event );
				}
			} }
		>
			<option disabled hidden value="default">
				{ t( 'Select a version to get started' ) }
			</option>
			{ versionGroups }
			<option value="more">{ t( 'Select more versions' ) }</option>
			{ referenceCount > 1 && (
				<option value="delete-column">
					{ t( 'Delete this column' ) }
				</option>
			) }
		</select>
	);

	if ( ! compact ) {
		return select;
	}

	// Show just the version's short code (e.g. WEB) over the select, which keeps
	// its own arrow, focus outline and full list. The select's own text is
	// hidden, and the code sets how wide it is.
	return (
		<span className={ styles.compact } dir="ltr">
			<span className={ styles.compactLabel } aria-hidden="true">
				{ selected?.code ?? t( 'Select a version to get started' ) }
			</span>
			{ select }
		</span>
	);
}

VersionSelect.propTypes = {
	name: PropTypes.string,
	value: PropTypes.string,
	onChange: PropTypes.func.isRequired,
	large: PropTypes.bool,
	// Show only the selected version's short code, for narrow spaces.
	compact: PropTypes.bool,
	ariaLabel: PropTypes.string,
};
