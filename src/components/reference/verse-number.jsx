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
	const darkMode = useSelector( ( state ) => state.settings.darkMode );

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

	// Check system dark mode preference if darkMode is not explicitly set
	const systemDarkMode = window.matchMedia(
		'(prefers-color-scheme: dark)'
	).matches;
	const isDarkMode = darkMode === null ? systemDarkMode : darkMode;

	// Use different gray colors for bookmark icons based on dark mode
	const fill = isDarkMode ? '#eeeeee' : '#666';

	return (
		<span
			className={ classnames( styles.verseNumber ) }
			onClick={ addBookmarkAction }
			title={ book + ' ' + chapter + ':' + verse }
		>
			<span>{ verse }</span>
			<span className={ styles.verseNumberIcon }>
				<Bookmark fill={ fill } />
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
