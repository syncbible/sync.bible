// The trays, in the order they appear in the tray bar. This is a list, not a
// component, so fast refresh reloads the page when it changes, which is fine.
/* eslint-disable react-refresh/only-export-components */
import React from 'react';

// Tray components
import ReferenceSelector from '../reference-selector';
// Also used by the first-run screen, so it's in the main script anyway.
import VersionsTray from '../versions';

// Only the Go to tray is open by default, so the others are loaded separately
// to keep the main script small. They still load straight after the page
// shows, because closed trays are rendered in the background.
const WordDetails = React.lazy( () => import( '../word-details' ) );
const Search = React.lazy( () => import( '../search' ) );
const BookMarks = React.lazy( () => import( '../bookmarks' ) );
const Stats = React.lazy( () => import( '../stats' ) );
const Compare = React.lazy( () => import( '../compare' ) );
const DailyReadings = React.lazy( () => import( '../daily-readings' ) );
const SettingsTray = React.lazy( () => import( './settings' ) );
const Help = React.lazy( () => import( './help' ) );

// SVGs
import BookSvg from '../svg/book';
import BookmarksSvg from '../svg/bookmarks';
import CompareSvg from '../svg/compare';
import HelpSvg from '../svg/help';
import EyeSvg from '../svg/eye';
import SearchSvg from '../svg/search';
import StatsSvg from '../svg/stats';
import CalendarSvg from '../svg/calendar';
import CogSvg from '../svg/cog';
import LibraryBooksSvg from '../svg/library-books';

export const trays = [
	{
		visible: true,
		id: 'goto',
		text: 'Go to',
		component: ReferenceSelector,
		icon: <BookSvg />,
	},
	{
		visible: false,
		id: 'word',
		text: 'Words',
		component: WordDetails,
		icon: <EyeSvg />,
	},
	{
		visible: false,
		id: 'search',
		text: 'Search',
		component: Search,
		icon: <SearchSvg />,
	},
	{
		visible: false,
		id: 'bookmark',
		text: 'Bookmarks',
		component: BookMarks,
		icon: <BookmarksSvg />,
	},
	{
		visible: false,
		id: 'stats',
		text: 'Stats',
		component: Stats,
		icon: <StatsSvg />,
	},
	{
		visible: false,
		id: 'reference',
		text: 'Compare',
		component: Compare,
		icon: <CompareSvg />,
	},
	{
		visible: false,
		id: 'dailyreadings',
		text: 'Dailies',
		component: DailyReadings,
		icon: <CalendarSvg />,
	},
	{
		visible: false,
		id: 'versions',
		text: 'Versions',
		component: VersionsTray,
		icon: <LibraryBooksSvg />,
	},
	{
		visible: false,
		id: 'settings',
		text: 'Settings',
		component: SettingsTray,
		icon: <CogSvg />,
	},
	{
		visible: false,
		id: 'help',
		text: 'Help',
		component: Help,
		icon: <HelpSvg />,
	},
];
