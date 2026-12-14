// External
import PropTypes from 'prop-types';
import classnames from 'classnames';
import { useDispatch } from 'react-redux';

// Internal
import {
	addTray,
	goToReferenceAction,
	setReferenceInfo,
} from '../../actions';
import CopyToClipboard from '../copy-to-clipboard';
import AudioButton from '../audio-button';
import StatsSvg from '../svg/stats';
import CompareSvg from '../svg/compare';
import styles from './styles.module.scss';
import bible from '../../data/bible.js';
import { useTranslate } from '../../lib/i18n';
import activateOnKey from '../../lib/activate-on-key';

/** Title component for displaying book and chapter with copy functionality */
export default function Title( {
	book,
	chapter,
	version,
	customClickHandler,
	columnIndex,
} ) {
	const dispatch = useDispatch();
	const t = useTranslate();

	const tranlatedBook = bible.getTranslatedBookName( book, version );
	// Open the whole chapter.
	const goToChapter = () => {
		dispatch(
			goToReferenceAction(
				{ book, chapter: parseInt( chapter, 10 ), verse: 1 },
				columnIndex
			)
		);
	};

	// Open a tray for this chapter alongside any that are already open.
	const openTray = ( trayId ) => {
		dispatch( setReferenceInfo( { book, chapter } ) );
		dispatch( addTray( trayId ) );
	};

	const titleText = chapter && `${ tranlatedBook } ${ chapter }`;

	// There is a zero width character at the end of the title
	// This is so that when you copy the chapter the title doesn't get put on the same line as the first verse
	return (
		<h1
			className={ classnames( styles.heading, styles.chapterTitle ) }
			dir={ bible.isRtlVersion( version, book ) ? 'rtl' : 'ltr' }
			onClick={ goToChapter }
		>
			{ titleText }
			<span className={ styles.copyHidden }>
				<span
					className={ styles.titleButtons }
					onClick={ ( event ) => event.stopPropagation() }
				>
					{ chapter && (
						<AudioButton
							fill={ '#999' }
							book={ book }
							chapter={ chapter }
							version={ version }
						/>
					) }
					<CopyToClipboard
						fill={ '#999' }
						customClickHandler={ customClickHandler }
						customClickHandlerValue={ { book, chapter, version } }
						version={ version }
					/>
					<a
						title={ t( 'Stats' ) }
						aria-label={ t( 'Stats' ) }
						role="button"
						tabIndex={ 0 }
						onClick={ () => openTray( 'stats' ) }
						onKeyDown={ activateOnKey( () => openTray( 'stats' ) ) }
					>
						<StatsSvg fill={ '#999' } />
					</a>
					<a
						title={ t( 'Compare' ) }
						aria-label={ t( 'Compare' ) }
						role="button"
						tabIndex={ 0 }
						onClick={ () => openTray( 'reference' ) }
						onKeyDown={ activateOnKey( () =>
							openTray( 'reference' )
						) }
					>
						<CompareSvg fill={ '#999' } />
					</a>
				</span>
			</span>
		</h1>
	);
}

Title.propTypes = {
	book: PropTypes.string.isRequired,
	chapter: PropTypes.oneOfType( [ PropTypes.string, PropTypes.number ] ),
	version: PropTypes.string.isRequired,
	customClickHandler: PropTypes.func,
	columnIndex: PropTypes.number,
};
