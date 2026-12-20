// External
import classnames from 'classnames';
import memoize from 'lodash/memoize.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import storage from 'redux-persist-indexeddb-storage';

// Internal
import CrossReferenceMap from '../cross-reference-map/cross-reference-map.jsx';
import SharedWordMap from '../cross-reference-map/shared-word-map.jsx';
import WordMap from '../cross-reference-map/word-map.jsx';
import { getPassageAddress } from '../lib/cross-reference-map.js';
import { FIRST_VERSES, readMapPage, writeMapPage } from '../lib/map-address.js';
import { indexWords, searchMap } from '../lib/map-search.js';
import { getReferenceText } from '../lib/reference.js';
import { getWordColor } from '../lib/word-map.js';
import { isStrongs } from '../lib/word.js';
import AddBox from '../verse-map/add-box';
import { getName } from '../verse-map/node-looks.js';
import Pill from '../verse-map/pill';
import verseMapStyles from '../verse-map/styles.module.scss';
import VerseMap from '../verse-map/verse-map.jsx';
import styles from './styles.module.scss';

const VIEWS = [
	{ view: '2d', name: '2D' },
	{ view: '3d', name: '3D' },
	{ view: 'circle', name: 'Circle' },
	{ view: 'line', name: 'Line' },
];
// What the circle and line show.
const LINKS = [
	{ links: 'references', name: 'Cross references' },
	{ links: 'words', name: 'Words' },
	{ links: 'shared', name: 'Shared words' },
];

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ path }` );
	}
	return response.json();
};

// How the main app colours words: 'family', or by number. Its settings are
// kept in the browser by redux-persist, each part as JSON in JSON.
const readHighlightSetting = async () => {
	try {
		const saved = await storage( 'syncbible' ).getItem( 'persist:primary' );
		return JSON.parse( JSON.parse( saved ).settings ).highlightWordsWith;
	} catch {
		return null;
	}
};

// A verse's id, such as John.3.16, as { book, chapter, verse }.
const toReference = ( id ) => {
	const [ book, chapter, verse ] = id.split( '.' );
	return { book, chapter: Number( chapter ), verse: Number( verse ) };
};

/** Verses and words, shown as a map, their cross references, or where the words are. */
export default function MapPage() {
	const [ page, setPage ] = useState( () =>
		readMapPage( window.location.search )
	);
	// The id of what was just opened, for the map to scroll to.
	const [ latest, setLatest ] = useState( null );
	// { id } when a pill is clicked, for the map to scroll to.
	const [ showing, setShowing ] = useState( null );
	const [ data, setData ] = useState( null );
	const [ families, setFamilies ] = useState( null );
	const [ highlightWordsWith, setHighlightWordsWith ] = useState( null );
	const [ error, setError ] = useState( null );
	// Where in the header a view puts its own buttons and count.
	const [ controls, setControls ] = useState( null );
	const { opened, view, links, isAll, most, versions } = page;
	// The circle and line, rather than the map of nodes.
	const isBible = view === 'circle' || view === 'line';

	useEffect( () => {
		Promise.all( [
			fetchJson( 'bibles/original' ),
			fetchJson( 'data/strongsDictionary' ),
			// As text, because Vite makes JSON twice the size.
			import( '../data/english-words.json?raw' ),
			// The map still works without it.
			fetchJson( 'bibles/KJV' ).catch( () => ( { books: {} } ) ),
		] )
			.then( ( [ original, dictionary, english, kjv ] ) =>
				setData( {
					text: original.books,
					dictionary,
					kjv: kjv.books,
					usualEnglish: JSON.parse( english.default ),
				} )
			)
			.catch( ( err ) => setError( err.message ) );
		// Only for colours, so the page can do without.
		fetchJson( 'data/strongsObjectWithFamilies' )
			.then( setFamilies )
			.catch( () => {} );
		readHighlightSetting().then( setHighlightWordsWith );
	}, [] );

	// Back and forward.
	useEffect( () => {
		const onPopState = () => {
			setLatest( null );
			setPage( readMapPage( window.location.search ) );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const getHref = ( changes ) => writeMapPage( { ...page, ...changes } );
	// Each change can be undone with Back, unless it replaces the last.
	const go = ( changes, newLatest = null, isReplacing = false ) => {
		const search = getHref( changes );
		window.history[ isReplacing ? 'replaceState' : 'pushState' ](
			null,
			'',
			search
		);
		setLatest( newLatest );
		setPage( readMapPage( search ) );
	};
	const onGo = ( event ) => {
		// Leave opening in a new tab or window to the browser.
		if (
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		event.preventDefault();
		const search = event.currentTarget.getAttribute( 'href' );
		window.history.pushState( null, '', search );
		setLatest( null );
		setPage( readMapPage( search ) );
	};

	const getColor = useCallback(
		( strongs ) => getWordColor( strongs, highlightWordsWith, families ),
		[ highlightWordsWith, families ]
	);

	// It takes a moment, so not until it's needed.
	const getIndex = useMemo(
		() =>
			memoize( () =>
				indexWords( {
					text: data.text,
					translation: data.kjv,
					dictionary: data.dictionary,
					usualEnglish: data.usualEnglish,
				} )
			),
		[ data ]
	);

	const openIds = new Set( opened.map( ( { id } ) => id ) );
	const onAdd = ( id ) =>
		openIds.has( id )
			? setShowing( { id } )
			: go( { opened: [ ...opened, { id, limit: FIRST_VERSES } ] }, id );

	// What each pill is called, as on the map.
	const getPillNode = ( id ) =>
		isStrongs( id )
			? {
					type: 'word',
					strongs: id,
					forms: [ data?.dictionary[ id ]?.lemma || '' ],
					english: data?.usualEnglish[ id ],
			  }
			: { type: 'verse', label: getReferenceText( toReference( id ) ) };

	const viewName = isBible
		? LINKS.find( ( item ) => item.links === links ).name
		: 'Map';
	const names =
		isBible && links === 'references' && isAll
			? 'The whole Bible'
			: opened
					.map( ( { id } ) => getName( getPillNode( id ) ) )
					.join( ', ' );
	useEffect( () => {
		document.title = [ names, viewName, 'sync.bible' ]
			.filter( Boolean )
			.join( ' · ' );
	}, [ names, viewName ] );

	// The second switch, for what the circle and line show.
	const renderLinks = () =>
		isBible && (
			<nav
				className={ classnames( styles.switch, styles.links ) }
				aria-label="Links"
			>
				{ LINKS.map( ( item ) => (
					<a
						key={ item.links }
						href={ getHref( { links: item.links } ) }
						aria-current={
							item.links === links ? 'page' : undefined
						}
						onClick={ onGo }
					>
						{ item.name }
					</a>
				) ) }
			</nav>
		);

	const renderView = () => {
		if ( error ) {
			return <p className={ verseMapStyles.message }>{ error }</p>;
		}
		if ( ! data ) {
			return <p className={ verseMapStyles.message }>Loading…</p>;
		}
		if ( isBible && links === 'references' ) {
			return (
				<CrossReferenceMap
					opened={ opened }
					isAll={ isAll }
					isCircle={ view === 'circle' }
					controls={ controls }
					getHref={ getHref }
					go={ go }
					onGo={ onGo }
				/>
			);
		}
		if ( isBible && links === 'shared' ) {
			return (
				<SharedWordMap
					data={ data }
					opened={ opened }
					most={ most }
					getColor={ getColor }
					isCircle={ view === 'circle' }
					controls={ controls }
					getHref={ getHref }
					go={ go }
					onGo={ onGo }
				/>
			);
		}
		if ( isBible && links === 'words' ) {
			return (
				<WordMap
					data={ data }
					opened={ opened }
					getColor={ getColor }
					isCircle={ view === 'circle' }
					controls={ controls }
					getHref={ getHref }
					go={ go }
					onGo={ onGo }
				/>
			);
		}
		return (
			<VerseMap
				data={ data }
				opened={ opened }
				hasUnknown={ page.hasUnknown }
				latest={ latest }
				showing={ showing }
				is3d={ view === '3d' }
				onChange={ ( newOpened, newLatest ) =>
					go( { opened: newOpened }, newLatest )
				}
			/>
		);
	};

	return (
		<div className={ verseMapStyles.page }>
			<header className={ verseMapStyles.header }>
				<a
					className={ verseMapStyles.home }
					href="../"
					title="sync.bible"
				>
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<nav className={ styles.switch } aria-label="View">
					{ VIEWS.map( ( item ) => (
						<a
							key={ item.view }
							href={ getHref( { view: item.view } ) }
							aria-current={
								item.view === view ? 'page' : undefined
							}
							onClick={ onGo }
						>
							{ item.name }
						</a>
					) ) }
				</nav>
				<AddBox
					isDisabled={ ! data }
					openIds={ openIds }
					// Once the box has had the chance to show that it's focused.
					onPrepare={ () => setTimeout( getIndex ) }
					search={ ( text ) => searchMap( text, getIndex() ) }
					onAdd={ onAdd }
				/>
				{ opened.length > 0 && (
					<ul className={ verseMapStyles.pills } aria-label="Open">
						{ opened.map( ( { id } ) => (
							<Pill
								key={ id }
								node={ getPillNode( id ) }
								color={
									isStrongs( id ) ? getColor( id ) : undefined
								}
								// The map can scroll to it, and the others link
								// a verse to its place in the app.
								onShow={
									! isBible
										? () => setShowing( { id } )
										: undefined
								}
								href={
									isBible && ! isStrongs( id )
										? getPassageAddress(
												toReference( id ),
												versions.length
													? versions
													: [ 'KJV' ]
										  )
										: undefined
								}
								onRemove={ () =>
									go( {
										opened: opened.filter(
											( item ) => item.id !== id
										),
									} )
								}
							/>
						) ) }
					</ul>
				) }
				<div ref={ setControls } className={ styles.controls } />
				{ renderLinks() }
			</header>
			{ renderView() }
		</div>
	);
}
