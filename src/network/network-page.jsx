// External
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import memoize from 'lodash/memoize.js';

// Internal
import { indexWords, searchMap } from '../map/lib/map-search.js';
import AddBox from '../map/nodes/add-box.jsx';
import Companion from './companion.jsx';
import { readAddress, writeAddress } from './lib/address.js';
import {
	getAround,
	getCompanions,
	getCompany,
	getNetwork,
} from './lib/company.js';
import { getGroups } from './lib/groups.js';
import { placeWords } from './lib/layout.js';
import { getWords } from './lib/words.js';
import NetworkView from './network-view.jsx';
import styles from './styles.module.scss';

const LANGUAGES = [
	{ language: 'H', name: 'Hebrew' },
	{ language: 'G', name: 'Greek' },
];
// How many words the whole network has, and how many companions a word has.
const SIZE = 160;
const COMPANIONS = 14;
const NODE_HEIGHT = 38;
const NOTHING_OPEN = new Set();

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn’t load ${ path }` );
	}
	return response.json();
};

// Far apart for groups next to each other in the list.
const getGroupColor = ( index ) =>
	`oklch(0.65 0.16 ${ Math.round( index * 137.5 ) % 360 })`;

// The words and links, with what they look like and where they are.
const arrange = ( { nodes, links }, { dictionary, usualEnglish } ) => {
	const groups = getGroups( nodes, links );
	// Group by group, so that each starts out together.
	const items = groups.flatMap( ( group, index ) =>
		group.map( ( id ) => {
			const english = usualEnglish[ id ] || id;
			const lemma = dictionary[ id ]?.lemma || '';
			return {
				id,
				english,
				lemma,
				color: getGroupColor( index ),
				width: Math.max( english.length, lemma.length, 3 ) * 7.6 + 18,
				height: NODE_HEIGHT,
			};
		} )
	);
	const places = placeWords( items, links );
	return {
		nodes: items.map( ( item ) => ( {
			...item,
			...places.get( item.id ),
		} ) ),
		links,
	};
};

/** A network of the words that are often in the same verses. */
export default function NetworkPage() {
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ page, setPage ] = useState( () =>
		readAddress( window.location.search )
	);
	// The word to move the picture to, when it's chosen from somewhere else.
	const [ latest, setLatest ] = useState( page.word );
	const panelRef = useRef( null );
	const { language, word } = page;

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

	// Back and forward.
	useEffect( () => {
		const onPopState = () => {
			const next = readAddress( window.location.search );
			setLatest( next.word );
			setPage( next );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const go = useCallback( ( next, newLatest = null ) => {
		window.history.pushState( null, '', writeAddress( next ) );
		setLatest( newLatest );
		setPage( next );
		panelRef.current?.scrollTo( 0, 0 );
	}, [] );

	const pairs = useMemo(
		() => data && getCompany( data.words, data.usualEnglish, language ),
		[ data, language ]
	);
	const whole = useMemo(
		() => pairs && arrange( getNetwork( pairs, SIZE ), data ),
		[ pairs, data ]
	);
	// A word that isn't in the whole network can only be shown with its own.
	const isInWhole = whole?.nodes.some( ( { id } ) => id === word );
	const isAround = !! word && ( page.isAround || ! isInWhole );
	const shown = useMemo(
		() =>
			isAround && pairs
				? arrange( getAround( pairs, word, COMPANIONS ), data )
				: whole,
		[ isAround, pairs, word, data, whole ]
	);
	const map = useMemo( () => ( { ...shown, latest } ), [ shown, latest ] );

	const onChoose = useCallback(
		( id ) => go( { language, word: id, isAround: page.isAround } ),
		[ go, language, page.isAround ]
	);
	const onFind = ( id ) =>
		go( { language: id[ 0 ], word: id, isAround: page.isAround }, id );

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

	const renderWord = () => {
		const { lemma, translit, xlit } = data.dictionary[ word ] || {};
		const companions = getCompanions( pairs, word, COMPANIONS );
		return (
			<>
				<h2>
					{ data.usualEnglish[ word ] || word } <bdi>{ lemma }</bdi>{ ' ' }
					<i>{ translit || xlit }</i>
				</h2>
				<div className={ styles.actions }>
					{ isInWhole && (
						<button
							type="button"
							className={ styles.quiet }
							onClick={ () =>
								go(
									{ language, word, isAround: ! isAround },
									word
								)
							}
						>
							{ isAround
								? 'Show it among all words'
								: 'Show only the words around it' }
						</button>
					) }
					<button
						type="button"
						className={ styles.quiet }
						onClick={ () =>
							go( { language, word: null, isAround: false } )
						}
					>
						Show all words
					</button>
				</div>
				<p className={ styles.note }>
					{ companions.length > 0
						? 'Most often in the same verses as:'
						: 'It isn’t in the same verses as any other word often enough. Names and very common words are left out.' }
				</p>
				<ul>
					{ companions.map( ( { strongs, together } ) => (
						<Companion
							key={ `${ word }-${ strongs }` }
							data={ data }
							word={ word }
							strongs={ strongs }
							together={ together }
							onChoose={ onFind }
						/>
					) ) }
				</ul>
			</>
		);
	};

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<AddBox
					label="Find a word"
					isDisabled={ ! data }
					openIds={ NOTHING_OPEN }
					// Once the box has had the chance to show that it's focused.
					onPrepare={ () => setTimeout( getIndex ) }
					search={ ( text ) =>
						searchMap( text, getIndex() ).filter(
							( { type } ) => type === 'word'
						)
					}
					onAdd={ onFind }
				/>
				<div
					className={ styles.switch }
					role="group"
					aria-label="Language"
				>
					{ LANGUAGES.map( ( item ) => (
						<button
							key={ item.language }
							type="button"
							aria-pressed={ item.language === language }
							onClick={ () =>
								go( {
									language: item.language,
									word: null,
									isAround: false,
								} )
							}
						>
							{ item.name }
						</button>
					) ) }
				</div>
			</header>
			{ ! data && (
				<p className={ styles.message } role="status">
					{ error || 'Loading…' }
				</p>
			) }
			{ data && (
				<main className={ styles.body }>
					<NetworkView
						map={ map }
						word={ word }
						onChoose={ onChoose }
					/>
					<div ref={ panelRef } className={ styles.panel }>
						{ word ? (
							renderWord()
						) : (
							<>
								<h2>Words that keep company</h2>
								<p className={ styles.note }>
									Words are joined when they’re in the same
									verses more often than you’d expect by
									chance, with thicker lines for stronger
									links. Each colour is a group of words that
									mostly go together. Tap one to see its
									verses.
								</p>
							</>
						) }
					</div>
				</main>
			) }
		</div>
	);
}
