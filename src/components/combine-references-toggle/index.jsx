// External
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';

// Internal
import { settingsChange } from '../../actions';
import activateOnKey from '../../lib/activate-on-key';
import { useTranslate } from '../../lib/i18n';
import JoinFull from '../svg/join-full';
import JoinInner from '../svg/join-inner';

/** Switches the "Combine references" setting between overlap and all. */
export default function CombineReferencesToggle( { className, asButton } ) {
	const dispatch = useDispatch();
	const t = useTranslate();
	const showAll = useSelector(
		( state ) => state.settings.combineReferences === 'all'
	);
	const toggle = () =>
		dispatch(
			settingsChange( 'combineReferences', showAll ? 'overlap' : 'all' )
		);

	const props = {
		className,
		title: t( 'Combine all references' ),
		'aria-label': t( 'Combine all references' ),
		'aria-pressed': showAll,
		onClick: ( event ) => {
			event.stopPropagation();
			toggle();
		},
	};
	const icon = showAll ? <JoinFull /> : <JoinInner />;

	// A real button where it sits beside other buttons, such as the word
	// pills, so it is sized like them.
	if ( asButton ) {
		return (
			<button type="button" { ...props }>
				{ icon }
			</button>
		);
	}

	return (
		<a
			{ ...props }
			onKeyDown={ activateOnKey( toggle ) }
			role="button"
			tabIndex={ 0 }
		>
			{ icon }
		</a>
	);
}

CombineReferencesToggle.propTypes = {
	className: PropTypes.string,
	asButton: PropTypes.bool,
};
