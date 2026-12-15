// External
import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import {
	changeVersion,
	closeReferenceSelectorMobile,
	openReferenceSelectorMobile,
} from '../../actions';
import ReferenceSelectorMobile from '../reference-selector-mobile';
import ReferenceInput from '../reference-input';
import VersionSelect from '../version-select';
import bible from '../../data/bible.js';
import styles from './styles.module.scss';

/** Navigation component with reference selection and version controls */
const Navigation = ( { index, version } ) => {
	const dispatch = useDispatch();
	const handleChangeVersion = useCallback(
		( event ) => {
			dispatch( changeVersion( event.target.name, event.target.value ) );
			event.target.blur();
		},
		[ dispatch ]
	);
	const isOpen = useSelector(
		( state ) => state.referenceSelectorMobile[ index ]?.open
	);

	// Down moves from the reference being typed into the list of books.
	const handleKeyDown = ( event ) => {
		if ( event.target.name !== 'reference' ) {
			return;
		}
		const navigation = event.currentTarget;
		if ( event.key === 'ArrowDown' ) {
			event.preventDefault();
			if ( ! isOpen ) {
				dispatch( openReferenceSelectorMobile( index ) );
			}
			requestAnimationFrame( () => {
				const option =
					navigation.querySelector( '[data-option="current"]' ) ??
					navigation.querySelector( '[data-option]' );
				option?.focus();
			} );
		} else if ( event.key === 'Escape' && isOpen ) {
			dispatch( closeReferenceSelectorMobile( index ) );
		}
	};

	// Close the list of books when focus moves on from it and the input.
	const handleBlur = ( { currentTarget, relatedTarget } ) => {
		const isStillChoosing =
			currentTarget.contains( relatedTarget ) &&
			( relatedTarget.name === 'reference' ||
				relatedTarget.closest( '[data-options]' ) );
		if ( isOpen && relatedTarget && ! isStillChoosing ) {
			dispatch( closeReferenceSelectorMobile( index ) );
		}
	};

	const isRTL = bible.isRtlVersion( version );

	return (
		<div
			className={ styles.navigation }
			dir={ isRTL ? 'rtl' : 'ltr' }
			onKeyDown={ handleKeyDown }
			onBlur={ handleBlur }
		>
			<ReferenceSelectorMobile index={ index } version={ version } />
			<ReferenceInput version={ version } index={ index } />
			<VersionSelect
				name={ index.toString() }
				value={ version }
				onChange={ handleChangeVersion }
				compact
			/>
		</div>
	);
};

Navigation.propTypes = {
	index: PropTypes.oneOfType( [ PropTypes.string, PropTypes.number ] )
		.isRequired,
	version: PropTypes.string.isRequired,
};

export default Navigation;
