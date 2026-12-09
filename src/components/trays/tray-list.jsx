// External
import React, {
	Activity,
	Suspense,
	useEffect,
	useCallback,
	useState,
} from 'react';
import { useSelector, useDispatch } from 'react-redux';
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import { fetchData, settingsChange } from '../../actions';
import { mapVersionToData } from '../../lib/reference';
import TrayHeaderButtons from './tray-header-buttons';
import VersionSelect from '../version-select';
import LibraryBooksSvg from '../svg/library-books';
import GridSvg from '../svg/grid';
import styles from './styles.module.scss';
import {
	TRAY_WIDTH,
	TRAY_Z_INDEX_BASE,
	TRAY_Z_INDEX_INACTIVE,
} from '../../constants/dimensions';
import { useTranslate } from '../../lib/i18n';

const TrayList = ( { trays, sidebarWidth } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const activeTrays = useSelector( ( state ) => state.trays );
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const list = useSelector( ( state ) => state.list );
	const userInterface = useSelector( ( state ) => state.userInterface );
	const [ openKebab, setOpenKebab ] = useState( null );

	useEffect( () => {
		if ( ! openKebab ) return;
		const handleClickOutside = ( e ) => {
			if ( ! e.target.closest( '[data-kebab]' ) ) {
				setOpenKebab( null );
			}
		};
		document.addEventListener( 'mousedown', handleClickOutside );
		return () =>
			document.removeEventListener( 'mousedown', handleClickOutside );
	}, [ openKebab ] );

	// Calculate per-tray width by dividing sidebar width by number of active trays
	const trayWidth =
		activeTrays.length > 0 ? sidebarWidth / activeTrays.length : TRAY_WIDTH;

	// Helper to check if a tray has multiple list items
	const hasMultipleListItems = ( trayId ) => {
		return list.filter( ( item ) => item.listType === trayId ).length > 1;
	};

	const hasAnyListItems = ( trayId ) => {
		return list.some( ( item ) => item.listType === trayId );
	};

	// Helper to check if any items are open for a tray
	const hasOpenItemsForTray = ( trayId ) => {
		const itemsOfType = list.filter( ( item ) => item.listType === trayId );
		return itemsOfType.some( ( item ) => userInterface[ item.id ] );
	};

	// Opens the word grid with every word in the Words tray selected.
	const openWordGrid = () => {
		const words = [
			...new Set(
				list
					.filter( ( item ) => item.listType === 'word' )
					.map( ( item ) => item.data.lemma )
			),
		];
		window.open(
			`wordgrid/?strongs=${ words.join( '+' ) }`,
			'_blank',
			'noopener'
		);
	};

	const changeInterfaceLanguage = useCallback(
		( event ) => {
			dispatch( settingsChange( event.target.name, event.target.value ) );
			event.target.blur();
		},
		[ dispatch ]
	);

	useEffect( () => {
		// Load data for OT and NT
		const otData = mapVersionToData( 'Genesis', interfaceLanguage );
		const ntData = mapVersionToData( 'Matthew', interfaceLanguage );
		dispatch( fetchData( otData ) );
		if ( ntData !== otData ) {
			dispatch( fetchData( ntData ) );
		}
	}, [ interfaceLanguage, dispatch ] );

	// Render every panel once before hiding the closed ones, as before, so
	// their effects run with the panel closed. Otherwise the first time a
	// panel was opened after a reload, its open items would all count as
	// newly shown (e.g. useScrollIntoView would scroll to them).
	const [ hasMounted, setHasMounted ] = useState( false );
	useEffect( () => {
		setHasMounted( true );
	}, [] );

	return trays.map( ( tray ) => {
		const isActive = activeTrays.includes( tray.id );
		const hasListItems = hasMultipleListItems( tray.id );
		const hasTrayItems = hasAnyListItems( tray.id );

		// Calculate z-index: leftmost active tray gets highest z-index
		// This ensures overlapping trays stack correctly from left to right
		const trayPosition = activeTrays.indexOf( tray.id );
		const zIndex = isActive
			? TRAY_Z_INDEX_BASE - trayPosition
			: TRAY_Z_INDEX_INACTIVE;

		return (
			<div
				key={ tray.id }
				className={ classnames(
					styles.tray,
					isActive ? styles.visible : styles.hidden
				) }
				style={ {
					width: `${ trayWidth }px`,
					minWidth: `${ trayWidth }px`,
					zIndex: zIndex,
				} }
			>
				<div className={ styles.trayHeader }>
					<h3 className={ styles.trayTitle }>
						{ t( tray.text ) }
					</h3>
					<div className={ styles.trayHeaderRight }>
						{ [
							'word',
							'search',
							'bookmark',
						].includes( tray.id ) &&
							hasTrayItems && (
								<div className={ styles.versionMenuControl }>
									<button
										className={ styles.trayHeaderButton }
										type="button"
										tabIndex={ -1 }
										aria-hidden="true"
										title={ t( 'Select language' ) }
									>
										<LibraryBooksSvg />
									</button>
									<VersionSelect
										value={ interfaceLanguage }
										name="interfaceLanguage"
										onChange={ changeInterfaceLanguage }
										ariaLabel={ t( 'Select language' ) }
									/>
								</div>
							) }
						{ tray.id === 'word' && hasTrayItems && (
							<button
								className={ styles.trayHeaderButton }
								type="button"
								onClick={ openWordGrid }
								title={ t( 'Open in word grid' ) }
							>
								<GridSvg />
							</button>
						) }
						<TrayHeaderButtons
							trayId={ tray.id }
							trayText={ t( tray.text ) }
							hasListItems={ hasListItems }
							hasOpenItems={ hasOpenItemsForTray( tray.id ) }
						/>
					</div>
				</div>
				{ /* Closed panels stay mounted, keeping their state, but React
				only updates them when it's idle, so they don't slow down
				changing chapter or opening another panel. */ }
				<Activity
					mode={ isActive || ! hasMounted ? 'visible' : 'hidden' }
				>
					<Suspense fallback={ null }>
						<tray.component isActive={ isActive } />
					</Suspense>
				</Activity>
			</div>
		);
	} );
};

TrayList.propTypes = {
	trays: PropTypes.array.isRequired,
	sidebarWidth: PropTypes.number.isRequired,
};

export default React.memo( TrayList );
