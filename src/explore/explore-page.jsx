// External
import { useEffect, useMemo, useRef, useState } from 'react';
import memoize from 'lodash/memoize.js';

// Internal
import { getReferenceFromString } from '../lib/reference.js';
import { isStrongs } from '../lib/word.js';
import { getVerseName } from '../map/lib/cross-reference-map.js';
import { indexWords, searchMap } from '../map/lib/map-search.js';
import DeleteForeverSvg from '../components/svg/delete-forever';
import EyeSvg from '../components/svg/eye';
import ShuffleSvg from '../components/svg/shuffle';
import AddBox from '../map/nodes/add-box.jsx';
import BallPanel from './ball-panel.jsx';
import Balls from './balls.jsx';
import Choices from './choices.jsx';
import {
	addVerse,
	getLinks,
	getWords,
	readMap,
	removeVerse,
} from './lib/explore.js';
import { placeVerses } from './lib/layout.js';
import MapView from './map-view.jsx';
import styles from './styles.module.scss';
import VersePanel from './verse-panel.jsx';

const SAVED_KEY = 'explore-map';
const WORDS_KEY = 'explore-words';

// Somewhere to start: David's lion and bear, the light of the world, the
// lamb led to the slaughter, and the armour of God.
const STARTS = [
	'I Samuel.17.34',
	'John.8.12',
	'Isaiah.53.7',
	'Ephesians.6.17',
];

// A surprise has at least this many words to follow.
const SURPRISE_WORDS = 4;

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn’t load ${ path }` );
	}
	return response.json();
};

const readSaved = () => {
	try {
		return readMap( window.localStorage.getItem( SAVED_KEY ) );
	} catch {
		return readMap( null );
	}
};

const readShowsWords = () => {
	try {
		return window.localStorage.getItem( WORDS_KEY ) === 'true';
	} catch {
		return false;
	}
};

/**
 * Follow words from verse to verse, building a map of how they're linked. Words
 * are coloured balls, until they're asked for.
 */
export default function ExplorePage() {
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ map, setMap ] = useState( readSaved );
	const [ showsWords, setShowsWords ] = useState( readShowsWords );
	// { strongs, from }: the word whose verses are shown, and the verse it's
	// followed from, or null if it was searched for.
	const [ following, setFollowing ] = useState( null );
	// { id, from }: the verse that was just added.
	const [ added, setAdded ] = useState( null );
	const panelRef = useRef( null );
	const placesRef = useRef( new Map() );

	useEffect( () => {
		Promise.all( [
			fetchJson( 'bibles/original' ),
			fetchJson( 'bibles/KJV' ),
			fetchJson( 'data/strongsDictionary' ),
			// As text, because Vite makes JSON twice the size.
			import( '../map/english-words.json?raw' ),
		] )
			.then( ( [ original, kjv, dictionary, english ] ) =>
				setData( {
					text: original.books,
					kjv: kjv.books,
					dictionary,
					usualEnglish: JSON.parse( english.default ),
					words: getWords( original.books ),
				} )
			)
			.catch( ( err ) => setError( err.message ) );
	}, [] );

	useEffect( () => {
		try {
			window.localStorage.setItem( SAVED_KEY, JSON.stringify( map ) );
		} catch {
			// The map still works, but won't be here next time.
		}
	}, [ map ] );
	useEffect( () => {
		try {
			window.localStorage.setItem( WORDS_KEY, String( showsWords ) );
		} catch {
			// It's only for next time.
		}
	}, [ showsWords ] );

	const { verses, active } = map;
	const links = useMemo(
		() => ( data ? getLinks( data.words, verses ) : [] ),
		[ data, verses ]
	);
	const places = useMemo( () => {
		if ( data ) {
			placesRef.current = placeVerses( verses, links, placesRef.current );
		}
		return placesRef.current;
	}, [ data, verses, links ] );

	// It takes a moment, so not until something's searched for.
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

	const scrollUp = () => panelRef.current?.scrollTo( 0, 0 );
	const show = ( id ) => {
		setMap( ( current ) => ( { ...current, active: id } ) );
		setFollowing( null );
		setAdded( null );
		scrollUp();
	};
	const add = ( id, from = null ) => {
		setMap( ( current ) => addVerse( current, id ) );
		setFollowing( null );
		setAdded( verses.includes( id ) ? null : { id, from } );
		scrollUp();
	};
	const surprise = () => {
		const ids = [ ...data.words.wordsAt ]
			.filter( ( [ , words ] ) => words.length >= SURPRISE_WORDS )
			.map( ( [ id ] ) => id );
		add( ids[ Math.floor( Math.random() * ids.length ) ] );
	};
	const startAgain = () => {
		 
		if ( window.confirm( 'Clear your map and start a new one?' ) ) {
			setMap( readMap( null ) );
			setFollowing( null );
			setAdded( null );
		}
	};

	const renderStart = () => (
		<section className={ styles.start }>
			<h1>Follow a word</h1>
			<p>
				Start with a verse and tap a word to see where else the same
				Hebrew or Greek word is used. Each verse you pick joins your
				map, linked to every other verse there that shares a word with
				it.
			</p>
			<ul>
				{ STARTS.map( ( id ) => (
					<li key={ id }>
						<button
							type="button"
							className={ styles.button }
							onClick={ () => add( id ) }
						>
							{ getVerseName( getReferenceFromString( id ) ) }
						</button>
					</li>
				) ) }
				<li>
					<button
						type="button"
						className={ styles.button }
						onClick={ surprise }
					>
						Surprise me
					</button>
				</li>
			</ul>
		</section>
	);

	const renderBallStart = () => (
		<ul className={ styles.clusters }>
			{ STARTS.map( ( id ) => (
				<li key={ id }>
					<button
						type="button"
						className={ styles.cluster }
						aria-label={ getVerseName(
							getReferenceFromString( id )
						) }
						onClick={ () => add( id ) }
					>
						<Balls words={ data.words.wordsAt.get( id ) } />
					</button>
				</li>
			) ) }
			<li>
				<button
					type="button"
					className={ styles.cluster }
					aria-label="Surprise me"
					onClick={ surprise }
				>
					<ShuffleSvg />
				</button>
			</li>
		</ul>
	);

	const renderPanel = () => {
		const onFollow = ( strongs ) =>
			setFollowing( strongs && { strongs, from: active } );
		const onRemove = () => {
			setMap( removeVerse( map, active ) );
			setFollowing( null );
			setAdded( null );
		};
		if ( ! showsWords ) {
			return active ? (
				<BallPanel
					data={ data }
					map={ map }
					followed={ following?.strongs }
					onFollow={ onFollow }
					onAdd={ ( id ) => add( id, active ) }
					onRemove={ onRemove }
				/>
			) : (
				renderBallStart()
			);
		}
		// A word that was searched for.
		if ( following && ! following.from ) {
			return (
				<Choices
					key={ following.strongs }
					data={ data }
					strongs={ following.strongs }
					verses={ verses }
					onChoose={ ( id ) => add( id ) }
					onClose={ () => setFollowing( null ) }
				/>
			);
		}
		if ( ! active ) {
			return renderStart();
		}
		return (
			<VersePanel
				data={ data }
				map={ map }
				links={ links }
				followed={ following?.strongs }
				added={ added }
				onFollow={ onFollow }
				onAdd={ ( id ) => add( id, active ) }
				onShow={ show }
				onRemove={ onRemove }
			/>
		);
	};

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				{ showsWords && ( <AddBox
					isDisabled={ ! data }
					openIds={ new Set( verses ) }
					// Once the box has had the chance to show that it's focused.
					onPrepare={ () => setTimeout( getIndex ) }
					search={ ( text ) => searchMap( text, getIndex() ) }
					onAdd={ ( id ) => {
						if ( isStrongs( id ) ) {
							setFollowing( { strongs: id, from: null } );
							scrollUp();
						} else {
							add( id );
						}
					} }
				/> ) }
				<span className={ styles.space } />
				<button
					type="button"
					className={ styles.icon }
					aria-label="Show words"
					aria-pressed={ showsWords }
					onClick={ () => {
						setShowsWords( ! showsWords );
						setFollowing( null );
					} }
				>
					<EyeSvg />
				</button>
				{ verses.length > 0 && (
					<button
						type="button"
						className={ styles.icon }
						aria-label="New map"
						onClick={ startAgain }
					>
						<DeleteForeverSvg />
					</button>
				) }
			</header>
			{ ! data && (
				<p className={ styles.message } role="status">
					{ error || (
						<img
							className="loading-logo"
							src="../syncbible.svg"
							alt="Loading"
						/>
					) }
				</p>
			) }
			{ data && (
				<main className={ styles.body }>
					{ active && (
						<MapView
							places={ places }
							links={ links }
							active={ active }
							data={ data }
							showsWords={ showsWords }
							onShow={ show }
						/>
					) }
					<div ref={ panelRef } className={ styles.panel }>
						{ renderPanel() }
					</div>
				</main>
			) }
		</div>
	);
}
