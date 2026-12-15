// External
import React from 'react';
import { useSelector, shallowEqual } from 'react-redux';
import classnames from 'classnames';

// Internal
import ReferenceComponent from '../reference';
import WordList from '../word-list';
import { isWordReference } from '../../lib/reference';
import styles from './styles.module.scss';
import { DOCK_HEIGHT } from '../../constants/dimensions';
import { useTrayDimensions } from '../../hooks/useTrayDimensions';
import { useWordNavigation } from '../../hooks/use-word-navigation';

const ReferenceWrapper = () => {
	const { reference, inSync, searchSelect } = useSelector(
		( state ) => ( {
			reference: state.reference,
			inSync: state.settings.inSync,
			searchSelect: state.searchSelect,
		} ),
		shallowEqual
	);
	const { isMobile, customWidth, activeTraysCount } = useTrayDimensions();
	const wordNavigation = useWordNavigation();

	let references;

	if ( reference.length === 0 ) {
		return null;
	}

	const isSingle = reference[ 0 ]?.version === 'All';
	const hasWordList = reference.some( isWordReference );
	const isSyncedWordList =
		inSync &&
		reference.every(
			( singleReference ) =>
				isWordReference( singleReference ) &&
				singleReference.word === reference[ 0 ].word
		);

	if ( isSyncedWordList ) {
		references = (
			<WordList
				word={ reference[ 0 ].word }
				columns={ reference.map( ( { version }, index ) => ( {
					version,
					index,
				} ) ) }
			/>
		);
	} else if ( ( inSync || isSingle ) && ! hasWordList ) {
		references = (
			<ReferenceComponent reference={ reference[ 0 ] } index={ 0 } />
		);
	} else {
		references = reference.map( ( singleReference, index ) => {
			if ( isWordReference( singleReference ) ) {
				return (
					<WordList
						word={ singleReference.word }
						columns={ [
							{ version: singleReference.version, index },
						] }
						key={ index }
					/>
				);
			}

			return (
				<ReferenceComponent
					reference={ singleReference }
					key={ index }
					index={ index }
				/>
			);
		} );
	}

	const className = classnames(
		styles.referenceWrapper,
		searchSelect ? 'search-select' : null
	);

	// On mobile, sidebar overlays, so no margin adjustment needed
	const dynamicMargin = isMobile
		? DOCK_HEIGHT
		: activeTraysCount > 0
		? customWidth + DOCK_HEIGHT
		: DOCK_HEIGHT;

	return (
		<div
			className={ className }
			style={ { marginLeft: `${ dynamicMargin }px` } }
		>
			<div
				className={ styles.referenceWrapperInner }
				{ ...wordNavigation }
			>
				{ references }
			</div>
		</div>
	);
};

export default React.memo( ReferenceWrapper );
