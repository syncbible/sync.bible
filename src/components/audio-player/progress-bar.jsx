// External
import { useRef, useState, useSyncExternalStore } from 'react';

// Internal
import { audioPlayer } from '../../lib/audio/player';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';

const KEY_STEP = 0.05;

/**
 * How far through the chapter playback is, along the top of the player.
 * Click or drag it to move through the chapter, or use the arrow keys.
 */
export default function ProgressBar() {
	const t = useTranslate();
	const progress = useSyncExternalStore(
		audioPlayer.subscribeProgress,
		audioPlayer.getProgress
	);
	// While dragging, show where the pointer is and only seek on release, so
	// text to speech doesn't restart for every pixel.
	const [ dragging, setDragging ] = useState( null );
	const barRef = useRef( null );
	const shown = dragging ?? progress;

	const getFraction = ( event ) => {
		const rect = barRef.current.getBoundingClientRect();
		const isRtl = getComputedStyle( barRef.current ).direction === 'rtl';
		const offset = isRtl
			? rect.right - event.clientX
			: event.clientX - rect.left;
		return Math.min( Math.max( offset / rect.width, 0 ), 1 );
	};

	const onPointerDown = ( event ) => {
		event.currentTarget.setPointerCapture( event.pointerId );
		setDragging( getFraction( event ) );
	};

	const onPointerMove = ( event ) => {
		if ( dragging !== null ) {
			setDragging( getFraction( event ) );
		}
	};

	const onPointerUp = ( event ) => {
		if ( dragging !== null ) {
			audioPlayer.seek( getFraction( event ) );
			setDragging( null );
		}
	};

	const onKeyDown = ( event ) => {
		const steps = {
			ArrowLeft: -KEY_STEP,
			ArrowDown: -KEY_STEP,
			ArrowRight: KEY_STEP,
			ArrowUp: KEY_STEP,
		};
		if ( event.key in steps ) {
			event.preventDefault();
			audioPlayer.seek( progress + steps[ event.key ] );
		} else if ( event.key === 'Home' ) {
			event.preventDefault();
			audioPlayer.seek( 0 );
		} else if ( event.key === 'End' ) {
			event.preventDefault();
			audioPlayer.seek( 1 );
		}
	};

	return (
		<div
			className={ styles.progress }
			ref={ barRef }
			role="slider"
			tabIndex={ 0 }
			aria-label={ t( 'Progress' ) }
			aria-valuemin={ 0 }
			aria-valuemax={ 100 }
			aria-valuenow={ Math.round( shown * 100 ) }
			aria-valuetext={ `${ Math.round( shown * 100 ) }%` }
			onPointerDown={ onPointerDown }
			onPointerMove={ onPointerMove }
			onPointerUp={ onPointerUp }
			onPointerCancel={ () => setDragging( null ) }
			onKeyDown={ onKeyDown }
		>
			<div className={ styles.progressTrack }>
				<div
					className={ styles.progressFill }
					style={ { width: `${ shown * 100 }%` } }
				/>
			</div>
		</div>
	);
}
