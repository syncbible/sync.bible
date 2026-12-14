// External
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';

// Internal
import bible from '../../data/bible.js';
import { audioPlayer } from '../../lib/audio/player';
import { getNumberOfChapters } from '../../lib/audio/books';
import PlaySvg from '../svg/play';
import PauseSvg from '../svg/pause';
import SkipPreviousSvg from '../svg/skip-previous';
import SkipNextSvg from '../svg/skip-next';
import CloseSvg from '../svg/close';
import DownloadSvg from '../svg/download';
import PlaylistPlaySvg from '../svg/playlist-play';
import OfflinePanel from './offline-panel';
import ProgressBar from './progress-bar';
import styles from './styles.module.scss';
import { DOCK_HEIGHT } from '../../constants/dimensions';
import { useTrayDimensions } from '../../hooks/useTrayDimensions';
import { useTranslate } from '../../lib/i18n';

const RATES = [ 0.75, 1, 1.25, 1.5, 2 ];

/** Player bar shown at the bottom of the screen while listening */
export default function AudioPlayer() {
	const {
		status,
		book,
		chapter,
		version,
		verse,
		sources,
		sourceId,
		error,
		notice,
		rate,
		continuous,
	} = useSyncExternalStore( audioPlayer.subscribe, audioPlayer.getState );
	const data = useSelector( ( state ) => state.data );
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const t = useTranslate();
	const [ showOffline, setShowOffline ] = useState( false );
	const { isMobile, customWidth, activeTraysCount } = useTrayDimensions();

	// Line up with the reference columns, clear of the navigation and trays.
	const left =
		! isMobile && activeTraysCount > 0
			? customWidth + DOCK_HEIGHT
			: DOCK_HEIGHT;
	const isOpen = !! book;

	const playerRef = useRef( null );

	useEffect( () => {
		document.body.classList.toggle( 'audio-player-open', isOpen );
	}, [ isOpen ] );

	// Let the reference columns leave room for the player, whose height
	// depends on the font size chosen in settings.
	useEffect( () => {
		const player = playerRef.current;
		if ( ! isOpen || ! player ) {
			return;
		}

		const observer = new ResizeObserver( () => {
			document.body.style.setProperty(
				'--audio-player-height',
				`${ player.offsetHeight }px`
			);
		} );
		observer.observe( player );

		return () => {
			observer.disconnect();
			document.body.style.removeProperty( '--audio-player-height' );
		};
	}, [ isOpen ] );

	// Keep the player's copy of the text up to date for text to speech.
	useEffect( () => {
		audioPlayer.setData( data );
	}, [ data ] );

	if ( ! book ) {
		return null;
	}

	const source = sources.find( ( { id } ) => id === sourceId );
	const isPlaying = status === 'playing';
	// Name the book in the interface language, like the rest of the interface.
	const bookName =
		( interfaceLanguage &&
			bible.getTranslatedBookNameByLanguage( book, interfaceLanguage ) ) ||
		book;
	const title = `${ bookName } ${ chapter }${ verse ? ':' + verse : '' }`;

	return (
		<div
			className={ styles.audioPlayer }
			role="region"
			aria-label={ t( 'Audio' ) }
			style={ { left } }
			ref={ playerRef }
		>
			<ProgressBar />
			<div className={ styles.controls }>
				<button
					type="button"
					onClick={ () => audioPlayer.changeChapter( -1 ) }
					disabled={ chapter <= 1 }
					title={ t( 'Previous chapter' ) }
				>
					<SkipPreviousSvg fill="currentColor" />
				</button>
				<button
					type="button"
					onClick={ () =>
						isPlaying ? audioPlayer.pause() : audioPlayer.resume()
					}
					disabled={ status === 'loading' || ! source }
					title={ isPlaying ? t( 'Pause' ) : t( 'Play' ) }
					// no-hover opts out of the global hover background.
					className={ `${ styles.play } no-hover` }
				>
					{ isPlaying ? (
						<PauseSvg fill="currentColor" />
					) : (
						<PlaySvg fill="currentColor" />
					) }
				</button>
				<button
					type="button"
					onClick={ () => audioPlayer.changeChapter( 1 ) }
					disabled={ chapter >= getNumberOfChapters( book ) }
					title={ t( 'Next chapter' ) }
				>
					<SkipNextSvg fill="currentColor" />
				</button>
			</div>

			{ /* The title and the choice of recording, on the left. */ }
			<div className={ styles.summary }>
				<div className={ styles.details }>
					<div className={ styles.title } dir="auto">
						{ title }
					</div>
					<div className={ styles.meta } dir="auto">
						{ version }
						{ status === 'loading' && ` · ${ t( 'Loading…' ) }` }
					</div>
					{ error && (
						<div className={ styles.error } dir="auto">
							{ t( error ) }
						</div>
					) }
					{ ! error && notice && (
						<div className={ styles.notice } dir="auto">
							{ t( notice ) }
						</div>
					) }
					{ ! error && source?.note && (
						<div className={ styles.notice } dir="auto">
							{ t( source.note ) }
						</div>
					) }
				</div>
				{ sources.length > 0 && (
					<select
						className={ styles.source }
						value={ sourceId || '' }
						onChange={ ( event ) =>
							audioPlayer.setSource( event.target.value )
						}
						title={ t( 'Recording' ) }
					>
						{ sources.map( ( { id, label, labelVars } ) => (
							<option key={ id } value={ id } dir="auto">
								{ t( label, labelVars ) }
							</option>
						) ) }
					</select>
				) }
			</div>

			<div className={ styles.options }>
				{ /* Each click moves to the next speed, back to the slowest after the fastest. */ }
				<button
					type="button"
					// no-hover opts out of the global hover background.
					className={ `${ styles.speed } no-hover` }
					onClick={ () =>
						audioPlayer.setRate(
							RATES[ ( RATES.indexOf( rate ) + 1 ) % RATES.length ]
						)
					}
					title={ t( 'Speed' ) }
					aria-label={ `${ t( 'Speed' ) }: ${ rate }×` }
				>
					{ rate }×
				</button>
				<label
					className={ styles.toggle }
					title={ t( 'Carry on to the next chapter' ) }
				>
					<input
						type="checkbox"
						checked={ continuous }
						onChange={ ( event ) =>
							audioPlayer.setContinuous( event.target.checked )
						}
					/>
					<PlaylistPlaySvg fill="currentColor" />
					<span className={ styles.visuallyHidden } dir="auto">
						{ t( 'Continue' ) }
					</span>
				</label>
				<span className={ styles.divider } />
				<button
					type="button"
					onClick={ () => setShowOffline( ! showOffline ) }
					title={ t( 'Offline listening' ) }
					aria-expanded={ showOffline }
					className={ showOffline ? styles.active : null }
				>
					<DownloadSvg />
				</button>
				<button
					type="button"
					onClick={ () => {
						audioPlayer.stop();
						setShowOffline( false );
					} }
					title={ t( 'Close' ) }
					className={ styles.close }
				>
					<CloseSvg />
				</button>
			</div>

			{ showOffline && (
				<OfflinePanel sourceId={ sourceId } book={ book } />
			) }
		</div>
	);
}
