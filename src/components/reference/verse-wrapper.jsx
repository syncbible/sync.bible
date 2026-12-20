// External
import { useRef, useState, useSyncExternalStore } from 'react';
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useDispatch } from 'react-redux';

// Internal
import CopyToClipboard from '../copy-to-clipboard';
import AudioButton from '../audio-button';
import StatsSvg from '../svg/stats';
import CompareSvg from '../svg/compare';
import HubSvg from '../svg/hub';
import { addTray, setReferenceInfo } from '../../actions';
import { getVerseMapAddress } from '../../lib/cross-reference-map-address';
import { useTranslate } from '../../lib/i18n';
import activateOnKey from '../../lib/activate-on-key';
import Verse from './verse';
import VerseNumber from './verse-number';
import styles from './styles.module.scss';
import bible from '../../data/bible.js';
import { audioPlayer } from '../../lib/audio/player';

const getClassName = ( book, version ) => {
	if (
		( version === 'original' || version === 'accented' ) &&
		bible.Data.otBooks.indexOf( book ) > -1
	) {
		return classnames( styles.verse, styles.hebrew );
	}

	if ( version === 'OPV' || version === 'TPV' || version === 'NMV' ) {
		return classnames( styles.verse, styles.farsi );
	}

	return styles.verse;
};

/** Component for wrapping verses with numbers and copy functionality */
export default function VerseWrapper( {
	book,
	version,
	chapter,
	verse,
	isCurrentRef,
	lang,
	columnIndex,
} ) {
	const dispatch = useDispatch();
	const t = useTranslate();
	const verseWrapperRef = useRef( null );
	const reference = { book, chapter: chapter - 1, verse: verse - 1 };
	// The verse buttons are only rendered for the verse under the pointer and
	// the current verse, rather than for every verse on the page.
	const [ isHovered, setIsHovered ] = useState( false );
	const showActions = isHovered || !! isCurrentRef;

	// Open a tray for this verse alongside any that are already open.
	const openTray = ( event, trayId ) => {
		event.stopPropagation();
		dispatch( setReferenceInfo( { book, chapter, verse } ) );
		dispatch( addTray( trayId ) );
	};
	const isBeingRead = useSyncExternalStore( audioPlayer.subscribe, () => {
		const audioState = audioPlayer.getState();
		return (
			audioState.book === book &&
			audioState.chapter === chapter &&
			audioState.verse === verse &&
			audioState.version === version
		);
	} );
	return (
		<div
			lang={ lang }
			data-verse={ isCurrentRef ? 'current' : '' }
			className={ classnames(
				styles.verseWrapper,
				isCurrentRef ? styles.isCurrent : null,
				isBeingRead ? styles.isBeingRead : null
			) }
			dir={ bible.isRtlVersion( version, book ) ? 'rtl' : 'ltr' }
			ref={ verseWrapperRef }
			onMouseEnter={ () => setIsHovered( true ) }
			onMouseLeave={ () => setIsHovered( false ) }
		>
			{ chapter && verse && (
				<div className={ styles.helpers }>
					<VerseNumber
						book={ book }
						chapter={ chapter }
						verse={ verse }
						isCurrentRef={ isCurrentRef }
						columnIndex={ columnIndex }
					/>
				</div>
			) }
			<div className={ getClassName( book, version ) }>
				<Verse reference={ reference } version={ version } />
			</div>
			{ chapter && verse && showActions && (
				// Sits in the gutter beside the verse number, clear of the text
				// and the other verse numbers.
				<div className={ styles.verseActions }>
					<AudioButton
						book={ book }
						chapter={ chapter }
						verse={ verse }
						version={ version }
					/>
					<CopyToClipboard textToCopy={ verseWrapperRef } />
					<a
						title={ t( 'Stats' ) }
						aria-label={ t( 'Stats' ) }
						role="button"
						tabIndex={ 0 }
						onClick={ ( event ) => openTray( event, 'stats' ) }
						onKeyDown={ activateOnKey( ( event ) =>
							openTray( event, 'stats' )
						) }
					>
						<StatsSvg />
					</a>
					<a
						title={ t( 'Compare' ) }
						aria-label={ t( 'Compare' ) }
						role="button"
						tabIndex={ 0 }
						onClick={ ( event ) => openTray( event, 'reference' ) }
						onKeyDown={ activateOnKey( ( event ) =>
							openTray( event, 'reference' )
						) }
					>
						<CompareSvg />
					</a>
					<a
						title={ t( 'Verse map' ) }
						aria-label={ t( 'Verse map' ) }
						href={ getVerseMapAddress( { book, chapter, verse } ) }
						target="_blank"
						rel="noreferrer"
					>
						<HubSvg />
					</a>
				</div>
			) }
		</div>
	);
}

VerseWrapper.propTypes = {
	book: PropTypes.string.isRequired,
	version: PropTypes.string.isRequired,
	chapter: PropTypes.number.isRequired,
	verse: PropTypes.number.isRequired,
	isCurrentRef: PropTypes.bool,
	lang: PropTypes.string,
	columnIndex: PropTypes.number,
};
