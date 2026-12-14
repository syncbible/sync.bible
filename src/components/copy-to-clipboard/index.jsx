// External
import PropTypes from 'prop-types';

// Internal
import CopySvg from '../svg/copy';
import styles from './styles.module.scss';
import copyToClipboardHelper from '../../lib/copy-to-clipboard-helper';
import activateOnKey from '../../lib/activate-on-key';
import { useTranslate } from '../../lib/i18n';

/** Component for copying text to clipboard with optional custom handler */
export default function CopyToClipboard( {
	fill,
	textToCopy,
	customClickHandler,
	customClickHandlerValue,
	version,
} ) {
	const t = useTranslate();
	const handleClick = ( event ) => {
		event.stopPropagation();
		if ( customClickHandler ) {
			customClickHandler( customClickHandlerValue ?? version );
		} else {
			copyToClipboardHelper( textToCopy );
		}
		event.target.focus();
	};

	return (
		<a
			className={ styles.copyToClipboard }
			onClick={ handleClick }
			onKeyDown={ activateOnKey( handleClick ) }
			role="button"
			tabIndex={ 0 }
			title={ t( 'Copy' ) }
			aria-label={ t( 'Copy' ) }
		>
			<CopySvg fill={ fill } />
		</a>
	);
}

CopyToClipboard.propTypes = {
	fill: PropTypes.string,
	textToCopy: PropTypes.oneOfType( [ PropTypes.string, PropTypes.object ] ),
	customClickHandler: PropTypes.func,
	customClickHandlerValue: PropTypes.object,
	version: PropTypes.string,
};
