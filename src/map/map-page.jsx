// External
import classnames from 'classnames';
import memoize from 'lodash/memoize.js';
import noop from 'lodash/noop.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import storage from 'redux-persist-indexeddb-storage';

// Internal
import ConnectionMap from '../cross-reference-map/connection-map.jsx';
import CrossReferenceMap from '../cross-reference-map/cross-reference-map.jsx';
import VerseVenn from '../cross-reference-map/verse-venn.jsx';
import mapStyles from '../cross-reference-map/styles.module.scss';
import useSliderValue from '../cross-reference-map/use-slider-value.js';
import { getPassageAddress } from '../lib/cross-reference-map.js';
import {
	FIRST_VERSES,
	getViewSettings,
	MOST_CONTEXT,
	readMapPage,
	rememberView,
	USES,
	writeMapPage,
} from '../lib/map-address.js';
import { indexWords, searchMap } from '../lib/map-search.js';
import { getReferenceText } from '../lib/reference.js';
import { getWordColor } from '../lib/word-map.js';
import { isStrongs } from '../lib/word.js';
import AddBox from '../verse-map/add-box';
import { getName } from '../verse-map/node-looks.js';
import Pill from '../verse-map/pill';
import verseMapStyles from '../verse-map/styles.module.scss';
import VerseMap from '../verse-map/verse-map.jsx';
import OpenVerses from './open-verses.jsx';
import styles from './styles.module.scss';
import WordGrid from './word-grid.jsx';

// The views, each with any shapes it can take, the first of which it opens on.
const VIEWS = [
	{
		view: 'nodes',
		name: 'Nodes',
		shapes: [
			{ shape: '2d', name: '2D' },
			{ shape: '3d', name: '3D' },
		],
	},
	{
		view: 'arcs',
		name: 'Arcs',
		shapes: [
			{ shape: 'circle', name: 'Circle' },
			{ shape: 'line', name: 'Line' },
		],
	},
	{
		view: 'venn',
		name: 'Venn',
		shapes: [
			{ shape: 'circles', name: 'Circles' },
			{ shape: 'rectangles', name: 'Rectangles' },
		],
	},
	{ view: 'grid', name: 'Grid', shapes: [] },
];
// What the circle and line can show, each on or off.
const LINKS = [
	{ kind: 'references', name: 'Cross references' },
	{ kind: 'words', name: 'Words' },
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

// Where each view's settings are kept, so they last when the page is reloaded.
const REMEMBERED_KEY = 'map-views';
const readRemembered = () => {
	try {
		return (
			JSON.parse( window.sessionStorage.getItem( REMEMBERED_KEY ) ) || {}
		);
	} catch {
		return {};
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
	// Where in the picture a view puts the switches: its bottom right, beside
	// any list. Null for the window's bottom right.
	const [ corner, setCorner ] = useState( null );
	// Where in the sidebar a view puts its own lists.
	const [ lists, setLists ] = useState( null );
	// What's hovered or focused, in the view or the sidebar: { arc }, { line },
	// { position } or { strongs }.
	const [ active, setActive ] = useState( null );
	// Each view's settings when it was last shown, in this tab.
	const [ remembered, setRemembered ] = useState( readRemembered );
	useEffect(
		() => setRemembered( ( all ) => rememberView( all, page ) ),
		[ page ]
	);
	useEffect( () => {
		try {
			window.sessionStorage.setItem(
				REMEMBERED_KEY,
				JSON.stringify( remembered )
			);
		} catch {
			// They're still remembered until the page is reloaded.
		}
	}, [ remembered ] );
	const { opened, view, links, shape, isAll, context, uses, versions } = page;
	// The arcs, Venn diagram and grid, rather than the map of nodes.
	const isBible = view !== 'nodes';
	// The views of the open words and verses, rather than of cross references.
	const hasLinks = view === 'arcs';
	const viewItem = VIEWS.find( ( item ) => item.view === view );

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

	// The arcs are named by their shape, as they were before they had one.
	const viewName = {
		nodes: 'Map',
		arcs: viewItem.shapes.find( ( item ) => item.shape === shape )?.name,
		venn: 'Venn',
		grid: 'Grid',
	}[ view ];
	const names =
		hasLinks && isAll
			? 'The whole Bible'
			: opened
					.map( ( { id } ) => getName( getPillNode( id ) ) )
					.join( ', ' );
	useEffect( () => {
		document.title = [ names, viewName, 'sync.bible' ]
			.filter( Boolean )
			.join( ' · ' );
	}, [ names, viewName ] );

	// Above the views, for what the circle and line show from the open verses.
	// The open words always show where they're used.
	const renderLinks = () =>
		hasLinks &&
		opened.some( ( { id } ) => ! isStrongs( id ) ) && (
			<div className={ styles.switch } role="group" aria-label="Links">
				{ LINKS.map( ( { kind, name } ) => (
					<button
						key={ kind }
						type="button"
						aria-pressed={ links.includes( kind ) }
						onClick={ () =>
							go( {
								links: links.includes( kind )
									? links.filter( ( item ) => item !== kind )
									: [ ...links, kind ],
							} )
						}
					>
						{ name }
					</button>
				) ) }
			</div>
		);

	// Above the views, for the shape of this one.
	const renderShapes = () => (
		<nav className={ styles.switch } aria-label="Shape">
			{ viewItem.shapes.map( ( item ) => (
				<a
					key={ item.shape }
					href={ getHref( { shape: item.shape } ) }
					aria-current={ item.shape === shape ? 'page' : undefined }
					onClick={ onGo }
				>
					{ item.name }
				</a>
			) ) }
		</nav>
	);

	// The map changes once the slider stops moving. Each change replaces the
	// last, so Back doesn't go through them all.
	const [ shownContext, onContextChange ] = useSliderValue(
		context,
		( value ) => go( { context: value }, null, true ),
		view
	);

	// How many verses either side of a verse count as near it, in every view
	// but the grid.
	const contextSlider = (
		<label className={ mapStyles.slider }>
			Context
			<input
				type="range"
				min={ 0 }
				max={ MOST_CONTEXT }
				step={ 1 }
				value={ shownContext }
				onChange={ onContextChange }
			/>
			<span className={ mapStyles.sliderValue }>
				{ shownContext === 0
					? 'the verse alone'
					: `${ shownContext } ${
							shownContext === 1 ? 'verse' : 'verses'
					  } either side` }
			</span>
		</label>
	);

	const [ shownStep, onStepChange ] = useSliderValue(
		USES.indexOf( uses ),
		( step ) => go( { uses: USES[ step ] }, null, true ),
		view
	);
	const most = USES[ shownStep ];
	const rareness =
		most === Infinity
			? 'in any number of verses'
			: `in up to ${ most.toLocaleString( 'en' ) } verses`;
	// Which of the open verses' words the nodes and circles show, or the arcs link them to
	// other verses by.
	const hasRareWords =
		opened.some( ( { id } ) => ! isStrongs( id ) ) &&
		( view === 'nodes' ||
			view === 'venn' ||
			( hasLinks && ! isAll && links.includes( 'words' ) ) );
	const usesSlider = (
		<label
			className={ mapStyles.slider }
			title={
				hasLinks
					? 'Link the open verses to others that share a word used in this many verses or fewer'
					: 'Show the open verses’ words that are used in this many verses or fewer'
			}
		>
			Rare words
			<input
				type="range"
				min={ 0 }
				max={ USES.length - 1 }
				step={ 1 }
				value={ shownStep }
				aria-valuetext={ rareness }
				onChange={ onStepChange }
			/>
			<span className={ mapStyles.sliderValue }>{ rareness }</span>
		</label>
	);

	// The views, then the view's shape, what the arcs show and the sliders.
	const switches = (
		<div className={ styles.switches }>
			<nav className={ styles.switch } aria-label="View">
				{ VIEWS.map( ( item ) => (
					<a
						key={ item.view }
						// As it was when it was last shown.
						href={ getHref(
							item.view === view
								? {}
								: getViewSettings( remembered, item.view )
						) }
						aria-current={ item.view === view ? 'page' : undefined }
						onClick={ onGo }
					>
						{ item.name }
					</a>
				) ) }
			</nav>
			{ viewItem.shapes.length > 0 && renderShapes() }
			{ renderLinks() }
			<div className={ styles.sliders }>
				{ /* The grid is only of where the words are. */ }
				{ opened.length > 0 && view !== 'grid' && contextSlider }
				{ hasRareWords && usesSlider }
			</div>
		</div>
	);

	const openWords = useMemo(
		() =>
			opened.map( ( { id } ) => id ).filter( ( id ) => isStrongs( id ) ),
		[ opened ]
	);
	const openReferences = opened
		.filter( ( { id } ) => ! isStrongs( id ) )
		.map( ( { id } ) => toReference( id ) );
	// Beside the picture in every view, or below it in a narrow window.
	const sidebar = data && opened.length > 0 && (
		<aside className={ styles.sidebar }>
			<OpenVerses
				data={ data }
				opened={ opened }
				references={ openReferences }
				getColor={ getColor }
				activeWord={ active?.strongs }
				setActive={ setActive }
				getHref={ getHref }
				onGo={ onGo }
			/>
			{ /* The arcs always have a list. */ }
			{ ! openReferences.length && ! hasLinks && (
				<p>Add a verse above to read it here.</p>
			) }
			<div ref={ setLists } />
		</aside>
	);

	const renderView = () => {
		if ( error ) {
			return <p className={ verseMapStyles.message }>{ error }</p>;
		}
		if ( ! data ) {
			return <p className={ verseMapStyles.message }>Loading…</p>;
		}
		// The whole Bible's cross references, for now only from the address.
		if ( hasLinks && isAll ) {
			return (
				<CrossReferenceMap
					opened={ opened }
					isAll={ isAll }
					isCircle={ shape === 'circle' }
					controls={ controls }
					setCorner={ setCorner }
					getHref={ getHref }
					go={ go }
					onGo={ onGo }
				/>
			);
		}
		if ( view === 'grid' ) {
			return (
				<WordGrid
					data={ data }
					words={ openWords }
					getColor={ getColor }
					activeWord={ active?.strongs }
					setActive={ setActive }
					onAdd={ onAdd }
				/>
			);
		}
		const renderConnections = ( setItsCorner ) => (
			<ConnectionMap
				data={ data }
				opened={ opened }
				links={ links }
				context={ context }
				uses={ uses }
				families={ families }
				getColor={ getColor }
				isCircle={ shape === 'circle' }
				isVenn={ view === 'venn' }
				isRectangles={ shape === 'rectangles' }
				controls={ controls }
				lists={ lists }
				active={ active }
				setActive={ setActive }
				setCorner={ setItsCorner }
				getHref={ getHref }
				go={ go }
				onGo={ onGo }
			/>
		);
		// The open verses by their words, beside the open words by their
		// verses.
		if ( view === 'venn' && openReferences.length > 0 ) {
			const isRectangles = shape === 'rectangles';
			return (
				<>
					<div
						className={ classnames(
							mapStyles.venns,
							isRectangles && mapStyles.vennsStacked
						) }
					>
						<div className={ mapStyles.vennsPart }>
							<VerseVenn
								data={ data }
								opened={ opened }
								context={ context }
								uses={ uses }
								getColor={ getColor }
								isRectangles={ isRectangles }
								controls={ controls }
								active={ active }
								setActive={ setActive }
								getHref={ getHref }
								onGo={ onGo }
							/>
						</div>
						{ openWords.length > 0 && (
							<div className={ mapStyles.vennsPart }>
								{ renderConnections( noop ) }
							</div>
						) }
					</div>
					<div
						ref={ setCorner }
						className={
							isRectangles
								? mapStyles.corner
								: mapStyles.vennsSwitches
						}
					/>
				</>
			);
		}
		if ( isBible ) {
			return renderConnections( setCorner );
		}
		return (
			<VerseMap
				data={ data }
				opened={ opened }
				hasUnknown={ page.hasUnknown }
				latest={ latest }
				showing={ showing }
				is3d={ shape === '3d' }
				context={ context }
				uses={ uses }
				getColor={ getColor }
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
			</header>
			<div className={ styles.body }>
				<main className={ styles.main }>
					{ renderView() }
					{ corner ? (
						createPortal( switches, corner )
					) : (
						<div className={ styles.floating }>{ switches }</div>
					) }
				</main>
				{ sidebar }
			</div>
		</div>
	);
}
