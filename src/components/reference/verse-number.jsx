// External
import PropTypes from 'prop-types';
import classnames from 'classnames';
import { useSelector, useDispatch, useStore } from 'react-redux';

// Internal
import {
	addToList,
	addTray,
	fetchDataAsync,
	goToReferenceAction,
} from '../../actions';
import styles from './styles.module.scss';
import Bookmark from '../svg/bookmark';
import { loadCrossReferences } from '../../lib/load-cross-references';

const VerseNumber = ( { book, chapter, verse, columnIndex } ) => {
	const dispatch = useDispatch();
	// Read the data when clicked, rather than re-rendering every verse number
	// whenever any data loads.
	const store = useStore();
	const inSync = useSelector( ( state ) => state.settings.inSync );
	const targetColumn = useSelector(
		( state ) => state.settings.targetColumn
	);

	const addBookmarkAction = async () => {
		dispatch( addTray( 'bookmark' ) );
		// The cross reference lookup code and data are loaded separately,
		// usually in the background before anyone clicks.
		const [ { getCrossReferences } ] = await Promise.all( [
			loadCrossReferences(),
			dispatch( fetchDataAsync( 'crossReferences' ) ),
		] );
		dispatch(
			addToList( {
				listType: 'bookmark',
				data: {
					reference: { book, chapter, verse },
				},
				results: getCrossReferences( store.getState().data, {
					book,
					chapter,
					verse,
				} ),
				visible: true,
			} )
		);
		// Only navigate if in sync mode OR this is the target column
		if ( inSync || columnIndex === targetColumn ) {
			dispatch( goToReferenceAction( { book, chapter, verse } ) );
		}
	};

	return (
		<span
			className={ classnames( styles.verseNumber ) }
			onClick={ addBookmarkAction }
			data-verse-number
			title={ book + ' ' + chapter + ':' + verse }
		>
			<span>{ verse }</span>
			<span className={ styles.verseNumberIcon }>
				<Bookmark />
			</span>
		</span>
	);
};

VerseNumber.propTypes = {
	book: PropTypes.string.isRequired,
	chapter: PropTypes.number.isRequired,
	verse: PropTypes.number.isRequired,
	isCurrentRef: PropTypes.bool,
	columnIndex: PropTypes.number,
};

export default VerseNumber;
