// External
import { useEffect, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { useStore } from 'react-redux';

// Internal
import VolumeUpSvg from '../svg/volume-up';
import styles from './styles.module.scss';
import { audioPlayer } from '../../lib/audio/player';
import { getBookIndex } from '../../lib/audio/books';
import { audioAvailability } from '../../lib/audio/availability';
import { useTranslate } from '../../lib/i18n';

/** Button to listen to a chapter, starting from an optional verse */
export default function AudioButton( {
	book,
	chapter,
	verse = 1,
	version,
	fill,
} ) {
	const store = useStore();
	const t = useTranslate();
	// Books without a single canonical chapter (e.g. the Harmony) have no audio.
	const hasBook = getBookIndex( book ) > -1;
	const isAvailable = useSyncExternalStore( audioAvailability.subscribe, () =>
		audioAvailability.get( version, book )
	);

	useEffect( () => {
		if ( hasBook && isAvailable === undefined ) {
			audioAvailability.load( version, book );
		}
	}, [ hasBook, isAvailable, version, book ] );

	// Hide the button until we know there's a recording or voice to play.
	if ( ! hasBook || ! isAvailable ) {
		return null;
	}

	const handleClick = ( event ) => {
		event.stopPropagation();
		event.preventDefault();
		audioPlayer.play( {
			book,
			chapter: parseInt( chapter ),
			verse,
			version,
			data: store.getState().data,
		} );
	};

	const title =
		verse > 1
			? t( 'Listen from verse {verse}', { verse } )
			: t( 'Listen to this chapter' );

	return (
		<a
			className={ styles.audioButton }
			onClick={ handleClick }
			onKeyDown={ ( event ) => {
				if ( event.key === 'Enter' || event.key === ' ' ) {
					handleClick( event );
				}
			} }
			tabIndex={ 0 }
			title={ title }
			aria-label={ title }
			role="button"
		>
			<VolumeUpSvg fill={ fill } />
		</a>
	);
}

AudioButton.propTypes = {
	book: PropTypes.string.isRequired,
	chapter: PropTypes.oneOfType( [ PropTypes.string, PropTypes.number ] )
		.isRequired,
	verse: PropTypes.number,
	version: PropTypes.string.isRequired,
	fill: PropTypes.string,
};
