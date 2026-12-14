// External
import { useEffect, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';

// Internal
import bible from '../../data/bible.js';
import { useLocale, useTranslate } from '../../lib/i18n';
import { getOfflineBook, getOfflineBookByKey } from '../../lib/audio/sources';
import {
	downloadBook,
	offlineAudio,
	refresh,
	removeBook,
} from '../../lib/audio/offline';
import styles from './styles.module.scss';

function formatBytes( bytes, locale ) {
	const gigabytes = bytes >= 1000 * 1000 * 1000;
	const value = bytes / ( gigabytes ? 1e9 : 1e6 );
	try {
		return new Intl.NumberFormat( locale, {
			style: 'unit',
			unit: gigabytes ? 'gigabyte' : 'megabyte',
			maximumFractionDigits: value < 10 ? 1 : 0,
		} ).format( value );
	} catch {
		return `${ value.toFixed( value < 10 ? 1 : 0 ) } ${
			gigabytes ? 'GB' : 'MB'
		}`;
	}
}

/** Download books for offline listening, and see and remove downloads */
export default function OfflinePanel( { sourceId, book } ) {
	const t = useTranslate();
	const locale = useLocale();
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const { supported, downloads, progress, usage, quota, error } =
		useSyncExternalStore( offlineAudio.subscribe, offlineAudio.getState );
	const [ currentBook, setCurrentBook ] = useState( null );
	const [ downloadedBooks, setDownloadedBooks ] = useState( {} );

	const size = ( bytes ) => formatBytes( bytes, locale );
	const bookName = ( name ) =>
		( interfaceLanguage &&
			bible.getTranslatedBookNameByLanguage(
				name,
				interfaceLanguage
			) ) ||
		name;

	useEffect( () => {
		refresh();
	}, [] );

	// The book being listened to, if this recording can be downloaded.
	useEffect( () => {
		let current = true;
		getOfflineBook( sourceId, book ).then( ( offlineBook ) => {
			if ( current ) {
				setCurrentBook( offlineBook );
			}
		} );
		return () => {
			current = false;
		};
	}, [ sourceId, book ] );

	// Names for the downloaded books.
	const downloadKeys = Object.keys( downloads ).sort().join( ',' );
	useEffect( () => {
		let current = true;
		Promise.all( Object.keys( downloads ).map( getOfflineBookByKey ) ).then(
			( books ) => {
				if ( current ) {
					setDownloadedBooks(
						Object.fromEntries(
							books
								.filter( Boolean )
								.map( ( item ) => [ item.key, item ] )
						)
					);
				}
			}
		);
		return () => {
			current = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ downloadKeys ] );

	if ( ! supported ) {
		return null;
	}

	const describe = ( item ) =>
		`${ bookName( item.book ) } · ${ t( item.label, item.labelVars ) }`;

	const renderAction = ( item ) => {
		const inProgress = progress[ item.key ];
		if ( inProgress ) {
			return (
				<span className={ styles.offlineStatus }>
					{ t( 'Downloading… {done} of {total}', inProgress ) }
				</span>
			);
		}
		if ( downloads[ item.key ]?.complete ) {
			return (
				<>
					<span className={ styles.offlineStatus }>
						{ t( 'Downloaded' ) }
					</span>
					<button
						type="button"
						onClick={ () => removeBook( item.key ) }
					>
						{ t( 'Remove' ) }
					</button>
				</>
			);
		}
		return (
			<button type="button" onClick={ () => downloadBook( item ) }>
				{ t( 'Download ({size})', { size: size( item.bytes ) } ) }
			</button>
		);
	};

	const offlineBytes = Object.values( downloads ).reduce(
		( total, item ) => total + item.bytes,
		0
	);

	return (
		<div className={ styles.offlinePanel } dir="auto">
			<div className={ styles.offlineHeading }>
				{ t( 'Offline listening' ) }
			</div>

			{ currentBook ? (
				<div className={ styles.offlineRow }>
					<span className={ styles.offlineName }>
						{ describe( currentBook ) }
					</span>
					{ renderAction( currentBook ) }
				</div>
			) : (
				<p>
					{ t(
						'This recording can’t be downloaded for offline listening.'
					) }
				</p>
			) }

			{ error && <p className={ styles.error }>{ t( error ) }</p> }

			<div className={ styles.offlineHeading }>
				{ t( 'Downloaded books' ) }
			</div>
			{ Object.keys( downloads ).length === 0 ? (
				<p>{ t( 'No books downloaded yet.' ) }</p>
			) : (
				Object.values( downloads ).map( ( item ) => (
					<div className={ styles.offlineRow } key={ item.key }>
						<span className={ styles.offlineName }>
							{ downloadedBooks[ item.key ]
								? describe( downloadedBooks[ item.key ] )
								: item.key }{ ' ' }
							<span className={ styles.offlineStatus }>
								{ size( item.bytes ) }
							</span>
						</span>
						<button
							type="button"
							onClick={ () => removeBook( item.key ) }
						>
							{ t( 'Remove' ) }
						</button>
					</div>
				) )
			) }

			<p className={ styles.notice }>
				{ usage !== null && quota !== null
					? t( 'Offline audio is using {used}. {free} available.', {
							used: size( offlineBytes ),
							free: size( Math.max( quota - usage, 0 ) ),
					  } )
					: t( 'Offline audio is using {used}.', {
							used: size( offlineBytes ),
					  } ) }{ ' ' }
				{ t(
					'Your browser may remove offline audio if your device runs low on space.'
				) }
			</p>
		</div>
	);
}

OfflinePanel.propTypes = {
	sourceId: PropTypes.string,
	book: PropTypes.string.isRequired,
};
