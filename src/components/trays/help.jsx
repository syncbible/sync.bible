// External
import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { PURGE } from 'redux-persist';

// Internal
import Download from '../svg/download';
import styles from './styles.module.scss';
import { useTranslate, useTranslatePlural } from '../../lib/i18n';
import activateOnKey from '../../lib/activate-on-key';

const HelpTray = () => {
	const t = useTranslate();
	const tn = useTranslatePlural();
	const dispatch = useDispatch();
	const data = useSelector( ( state ) => state.data );
	const [ cacheStatus, setCacheStatus ] = useState( {
		serviceWorkerActive: false,
		caches: [],
		totalCachedFiles: 0,
		loading: true,
	} );

	const checkCacheStatus = async () => {
		if ( 'serviceWorker' in navigator && 'caches' in window ) {
			try {
				// Check service worker status
				const registration =
					await navigator.serviceWorker.getRegistration();
				const serviceWorkerActive = !! (
					registration && registration.active
				);

				// Get all cache names
				const cacheNames = await caches.keys();

				// Get file count for each cache
				const cacheDetails = await Promise.all(
					cacheNames.map( async ( cacheName ) => {
						const cache = await caches.open( cacheName );
						const keys = await cache.keys();
						return {
							name: cacheName,
							fileCount: keys.length,
						};
					} )
				);

				const totalCachedFiles = cacheDetails.reduce(
					( sum, cache ) => sum + cache.fileCount,
					0
				);

				setCacheStatus( {
					serviceWorkerActive,
					caches: cacheDetails,
					totalCachedFiles,
					loading: false,
				} );
			} catch ( error ) {
				console.error( 'Error checking cache status:', error );
				setCacheStatus( {
					serviceWorkerActive: false,
					caches: [],
					totalCachedFiles: 0,
					loading: false,
				} );
			}
		} else {
			setCacheStatus( {
				serviceWorkerActive: false,
				caches: [],
				totalCachedFiles: 0,
				loading: false,
			} );
		}
	};

	useEffect( () => {
		checkCacheStatus();
	}, [] );

	const clearCache = async () => {
		if ( 'serviceWorker' in navigator && 'caches' in window ) {
			try {
				// Purge redux-persist state first
				dispatch( { type: PURGE, result: () => null } );

				// Wait a bit for purge to complete
				await new Promise( ( resolve ) => setTimeout( resolve, 100 ) );

				// Clear localStorage
				localStorage.clear();

				// Clear sessionStorage
				sessionStorage.clear();

				// Delete IndexedDB - wait for completion
				await new Promise( ( resolve, reject ) => {
					const request = indexedDB.deleteDatabase( 'syncbible' );
					request.onsuccess = () => resolve();
					request.onerror = () => reject( request.error );
					request.onblocked = () => {
						console.warn( 'IndexedDB deletion blocked' );
						resolve(); // Continue anyway
					};
				} );

				// Unregister all service workers
				const registrations =
					await navigator.serviceWorker.getRegistrations();
				for ( const registration of registrations ) {
					await registration.unregister();
				}

				// Delete all caches
				const cacheNames = await caches.keys();
				await Promise.all(
					cacheNames.map( ( cacheName ) =>
						caches.delete( cacheName )
					)
				);

				// Reload the page
				window.location.reload();
			} catch ( error ) {
				console.error( 'Error clearing cache:', error );
				alert(
					t(
						'Error clearing cache. Please try again or clear your browser cache manually.'
					)
				);
			}
		} else {
			alert(
				t(
					'Service worker or cache API not supported in this browser.'
				)
			);
		}
	};

	const exportFile = ( fileName ) => {
		const element = document.createElement( 'a' );
		const file = new Blob(
			[ JSON.stringify( data[ fileName ], null, '\t' ) ],
			{
				type: 'text/plain',
			}
		);
		element.href = URL.createObjectURL( file );
		element.download = fileName + '.json';
		document.body.appendChild( element ); // Required for this to work in FireFox
		element.click();
	};

	return (
		<div>
			<div id="helpPanel" className={ styles.helpPanel }>
				<div className="content">
					<div className="content-padding">
						<p>
							<a href="/help/index.html">
								{ t( 'Watch help videos.' ) }
							</a>
						</p>
						<h3>{ t( 'Keyboard shortcuts' ) }</h3>
						<ul>
							<li>
								<strong>{ t( 'Go to a reference:' ) }</strong>{ ' ' }
								{ t( 'just start typing' ) }
							</li>
							<li>
								<strong>{ t( 'Jump to chapter:' ) }</strong>{ ' ' }
								{ t( 'type a number' ) }
							</li>
							<li>
								<strong>{ t( 'Choose a book:' ) }</strong>{ ' ' }
								{ t(
									'press the down arrow while typing a reference'
								) }
							</li>
							<li>
								<strong>{ t( 'Choose a word:' ) }</strong>{ ' ' }
								{ t(
									'press Tab until you reach the text, then use the arrow keys and Enter'
								) }
							</li>
						</ul>
						<p>
							{ t(
								"Versions with a * are indexed with Strong's numbers."
							) }
						</p>
					</div>
				</div>

				<h3>{ t( 'Legacy versions' ) }</h3>
				<p>
					<a href="https://javascripture.github.io/javascripture">
						javascripture.org
					</a>
					{ ' | ' }
					<a href="https://syncbible.github.io/syncbible">
						syncbible-webkit
					</a>
				</p>

				<h3>{ t( 'Texts' ) }</h3>
				<p>
					{ t( 'Original:' ) }
					<br />
					<a href="https://github.com/openscriptures/morphhb">
						{ t( 'Hebrew' ) }
					</a>{ ' ' }
					|{ ' ' }
					<a href="https://github.com/morphgnt/tischendorf">
						{ t( 'Greek' ) }
					</a>
				</p>
				<p className={ styles.inline }>
					<a href="https://github.com/syncbible/sync.bible/blob/main/public/bibles/LC.json">
						{ t( 'Literal consistent' ) }
					</a>{ ' ' }
					<a
						className={ styles.export }
						title={ t( 'Export' ) }
						onClick={ () => exportFile( 'LC' ) }
						onKeyDown={ activateOnKey( () => exportFile( 'LC' ) ) }
						role="button"
						tabIndex={ 0 }
					>
						<Download />
					</a>
				</p>
				<p className={ styles.inline }>
					<a href="https://github.com/syncbible/sync.bible/blob/main/bibles/NMV_strongs.js">
						NMV_strongs
					</a>{ ' ' }
					<a
						className={ styles.export }
						title={ t( 'Export' ) }
						onClick={ () => exportFile( 'NMV_strongs' ) }
						onKeyDown={ activateOnKey( () =>
							exportFile( 'NMV_strongs' )
						) }
						role="button"
						tabIndex={ 0 }
					>
						<Download />
					</a>
				</p>
				<p>
					ESV: The Holy Bible, English Standard Version ©2011
					Crossway Bibles, a division of Good News Publishers. All
					rights reserved.
				</p>
				<p>
					<a href="https://revbible.com/about">
						Revised English Version® (REV®)
					</a>{ ' ' }
					Copyright © 2026 by Spirit & Truth Fellowship
					International. All rights reserved. Used by permission.
				</p>
				<p>
					<a href="https://www.dropbox.com/s/7e05iklpkrtn46n/Genesis%20-%20Jeremiah.pdf?dl=0">
						{ t( "Mark's Hebrew Literal" ) }
					</a>
					.<br />{ ' ' }
					<a href="https://www.dropbox.com/s/lrhzis4d9532gf4/Introduction.pdf?dl=0">
						{ t( 'Please read the introduction' ) }
					</a>
					.
				</p>
				<h3>{ t( 'Offline Status' ) }</h3>
				{ cacheStatus.loading ? (
					<p>{ t( 'Checking cache status...' ) }</p>
				) : (
					<div>
						<p>
							<strong>{ t( 'Service Worker:' ) }</strong>{ ' ' }
							{ cacheStatus.serviceWorkerActive ? (
								<span style={ { color: 'green' } }>
									✓ { t( 'Active' ) }
								</span>
							) : (
								<span style={ { color: 'red' } }>
									✗ { t( 'Not Active' ) }
								</span>
							) }
						</p>
						<p>
							<strong>{ t( 'Cached Files:' ) }</strong>{ ' ' }
							{ cacheStatus.totalCachedFiles }
						</p>
						{ cacheStatus.caches.length > 0 && (
							<div>
								<strong>{ t( 'Caches:' ) }</strong>
								<ul>
									{ cacheStatus.caches.map( ( cache ) => (
										<li key={ cache.name }>
											{ cache.name }:{ ' ' }
											{ tn(
												'{count} file',
												'{count} files',
												cache.fileCount
											) }
										</li>
									) ) }
								</ul>
							</div>
						) }
						<p>
							<strong>{ t( 'Offline Ready:' ) }</strong>{ ' ' }
							{ cacheStatus.serviceWorkerActive &&
							cacheStatus.totalCachedFiles > 0 ? (
								<span style={ { color: 'green' } }>
									✓ { t( 'Yes' ) }
								</span>
							) : (
								<span style={ { color: 'red' } }>
									✗ { t( 'No' ) }
								</span>
							) }
						</p>
					</div>
				) }
				<p>
					<a href="#" onClick={ clearCache }>
						{ t( 'Clear cache and reload' ) }
					</a>
				</p>
				<br />
				<br />
				<p>
					{ t( 'Built in Firefox.' ) }
					<br />
					{ t( 'Tested in Chrome.' ) }
				</p>
			</div>
		</div>
	);
};

export default React.memo( HelpTray );
