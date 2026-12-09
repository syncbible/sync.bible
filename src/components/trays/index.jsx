// External
import React from 'react';
import { useSelector } from 'react-redux';
import classnames from 'classnames';

// Internal
import styles from './styles.module.scss';
import TrayList from './tray-list';
import ResizeHandle from './resize-handle';
import TrayBar from '../tray-bar';
import { rootClasses } from '../utils';
import { selectAllSettings } from '../../selectors';
import { DOCK_HEIGHT } from '../../constants/dimensions';
import { useTrayDimensions } from '../../hooks/useTrayDimensions';

import { trays } from './tray-definitions';

const Trays = () => {
	const interfaceLanguage = useSelector(
		( state ) => state.settings.interfaceLanguage
	);
	const { darkMode, expandedSearchResults } =
		useSelector( selectAllSettings );
	const { customWidth, activeTraysCount } = useTrayDimensions();
	const drawerLeftOffset = DOCK_HEIGHT;

	if ( interfaceLanguage ) {
		return (
			<div className={ styles.trays }>
				<TrayBar trays={ trays } />
				<div
					className={ classnames(
						styles.customDrawer,
						rootClasses( darkMode, expandedSearchResults )
					) }
					style={ {
						width: `${ customWidth }px`,
						left: drawerLeftOffset,
						display: activeTraysCount > 0 ? undefined : 'none',
					} }
				>
					<div
						className={ styles.trayList }
						style={ { width: `${ customWidth }px` } }
					>
						<TrayList
							trays={ trays }
							sidebarWidth={ customWidth }
						/>
						<ResizeHandle />
					</div>
				</div>
			</div>
		);
	}

	return null;
};

export default React.memo( Trays );
