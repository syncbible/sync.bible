// External
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { removeTypeFromList } from '../../actions';
import DeleteForever from '../svg/delete-forever';
import { useTranslate } from '../../lib/i18n';

const Clear = ( { className, selectedTrayId } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const list = useSelector( ( state ) => state.list );

	// Check if this tray type supports clearing
	const CLEARABLE_TRAYS = [ 'bookmark', 'word', 'search' ];
	if ( ! CLEARABLE_TRAYS.includes( selectedTrayId ) ) {
		return null;
	}

	// Check if there are any items to clear
	const itemsOfType = list.filter(
		( { listType } ) => listType === selectedTrayId
	);
	if ( itemsOfType.length === 0 ) {
		return null;
	}

	const clearTray = ( event ) => {
		event.preventDefault();
		dispatch( removeTypeFromList( selectedTrayId ) );
	};

	return (
		<button
			onClick={ clearTray }
			title={ t( 'Clear' ) }
			className={ className }
		>
			<DeleteForever />
		</button>
	);
};

Clear.propTypes = {
	className: PropTypes.string,
	selectedTrayId: PropTypes.oneOf( [ 'bookmark', 'word', 'search' ] )
		.isRequired,
};

export default Clear;
