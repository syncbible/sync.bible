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
export default function CombineReferencesToggle( { className } ) {
	const dispatch = useDispatch();
	const t = useTranslate();
	const showAll = useSelector(
		( state ) => state.settings.combineReferences === 'all'
	);
	const toggle = () =>
		dispatch(
			settingsChange( 'combineReferences', showAll ? 'overlap' : 'all' )
		);

	return (
		<a
			className={ className }
			onClick={ ( event ) => {
				event.stopPropagation();
				toggle();
			} }
			onKeyDown={ activateOnKey( toggle ) }
			role="button"
			tabIndex={ 0 }
			title={ t( 'Combine all references' ) }
			aria-label={ t( 'Combine all references' ) }
			aria-pressed={ showAll }
		>
			{ showAll ? <JoinFull /> : <JoinInner /> }
		</a>
	);
}

CombineReferencesToggle.propTypes = {
	className: PropTypes.string,
};
