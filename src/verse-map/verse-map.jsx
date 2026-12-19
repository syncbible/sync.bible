// External
import memoize from 'lodash/memoize.js';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	FIRST_VERSES,
	readIs3d,
	readOpened,
	writeOpened,
} from '../lib/map-address.js';
import { indexWords, searchMap } from '../lib/map-search.js';
import { getMoreLimit, getWordVerses } from '../lib/verse-map.js';
import { getVerseEnglish } from '../lib/verse-english.js';
import { isStrongs } from '../lib/word.js';
import AddBox from './add-box';
import { buildMap, changeMap } from './build-map.js';
import FlatMap from './flat-map';
import Map3d from './map-3d';
import MapNode from './map-node';
import { getName } from './node-looks.js';
import Pill from './pill';
import styles from './styles.module.scss';

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ path }` );
	}
	return response.json();
};

export default function VerseMap() {
	// What the address said was open when the page loaded, or before there was a
	// map.
	const [ address, setAddress ] = useState( () =>
		readOpened( window.location.search )
	);
	const [ is3d, setIs3d ] = useState( () =>
		readIs3d( window.location.search )
	);
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// The map since it was changed, or null if it hasn't been: { opened, nodes,
	// edges, from, latest }, where opened is as getVerseMap takes it, from is the
	// id of the node that was opened or closed, and latest is the id of the node
	// to scroll to.
	const [ view, setView ] = useState( null );
	// The flat map, when it's showing.
	const flatRef = useRef( null );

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
	}, [] );

	const source = useMemo(
		() =>
			data && {
				usualEnglish: data.usualEnglish,
				getEnglish: ( { book: name, chapter: c, verse: v } ) =>
					getVerseEnglish( data.kjv[ name ]?.[ c - 1 ]?.[ v - 1 ] ),
				getVerse: ( { book: name, chapter: c, verse: v } ) =>
					data.text[ name ]?.[ c - 1 ]?.[ v - 1 ],
				getVerses: memoize( ( strongs ) =>
					getWordVerses( data.text, strongs )
				),
			},
		[ data ]
	);

	// Leave out numbers that aren't used, as there'd be nothing to show.
	const getKnown = ( opened ) =>
		opened.filter(
			( { id } ) => ! isStrongs( id ) || source.getVerses( id ).length
		);
	const start = useMemo(
		() => source && buildMap( getKnown( address.opened ), source ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ source, address ]
	);
	const current = view || start;
	const isEmpty = ! current?.nodes.length;

	const changeView = ( newView ) => {
		flatRef.current?.beforeChange();
		setView( newView );
	};
	const show = ( id ) => changeView( { ...current, latest: id } );

	// Each change can be undone with Back.
	const changeOpened = ( opened, latest = null ) => {
		window.history.pushState( null, '', writeOpened( opened, { is3d } ) );
		changeView( { ...changeMap( opened, current, source ), latest } );
	};

	const changeIs3d = ( value ) => {
		if ( value === is3d ) {
			return;
		}
		window.history.pushState(
			null,
			'',
			writeOpened( current.opened, { is3d: value } )
		);
		setIs3d( value );
	};

	useEffect( () => {
		const onPopState = () => {
			const newAddress = readOpened( window.location.search );
			setIs3d( readIs3d( window.location.search ) );
			if ( ! source ) {
				setAddress( newAddress );
				return;
			}
			changeView( {
				...changeMap( getKnown( newAddress.opened ), current, source ),
				latest: null,
			} );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	} );

	const onMore = ( { id, left } ) =>
		changeOpened(
			current.opened.map( ( item ) =>
				item.id === id
					? {
							...item,
							limit: getMoreLimit( {
								limit: item.limit,
								left,
								total: source.getVerses( id ).length,
							} ),
					  }
					: item
			),
			id
		);

	const onClickNode = ( { id, isOpen } ) => {
		const others = current.opened.filter( ( item ) => item.id !== id );
		if ( isOpen ) {
			changeOpened( others );
		} else {
			changeOpened( [ ...others, { id, limit: FIRST_VERSES } ], id );
		}
	};

	const openIds = new Set( current?.opened.map( ( { id } ) => id ) );
	const onAdd = ( id ) =>
		openIds.has( id ) ? show( id ) : onClickNode( { id, isOpen: false } );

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

	const places = new Map(
		current?.nodes.map( ( node ) => [ node.id, node ] )
	);

	const title = isEmpty
		? 'Verse map'
		: current.opened
				.map( ( { id } ) => getName( places.get( id ) ) )
				.join( ', ' );
	useEffect( () => {
		document.title = `${ title } · sync.bible`;
	}, [ title ] );

	let message = null;
	if ( error ) {
		message = error;
	} else if ( ! data ) {
		message = 'Loading…';
	} else if ( isEmpty ) {
		message =
			! view && ( address.opened.length || address.hasUnknown )
				? "There's no such verse or word. Add one above."
				: 'Nothing is open. Add a verse or word above.';
	}

	const renderNode = ( node, nodeRef = null ) => (
		<MapNode
			key={ node.id }
			node={ node }
			entry={ data.dictionary[ node.strongs ] }
			nodeRef={ nodeRef }
			onClick={ () => onClickNode( node ) }
			onMore={ () => onMore( node ) }
		/>
	);

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<h1 className={ styles.title }>Verse map</h1>
				<AddBox
					isDisabled={ ! data }
					openIds={ openIds }
					// Once the box has had the chance to show that it's focused.
					onPrepare={ () => setTimeout( getIndex ) }
					search={ ( text ) => searchMap( text, getIndex() ) }
					onAdd={ onAdd }
				/>
				{ current?.opened.length > 0 && (
					<ul className={ styles.pills } aria-label="Open">
						{ current.opened.map( ( { id } ) => (
							<Pill
								key={ id }
								node={ places.get( id ) }
								onShow={ () => show( id ) }
								onRemove={ () =>
									onClickNode( places.get( id ) )
								}
							/>
						) ) }
					</ul>
				) }
				<div
					className={ styles.views }
					role="group"
					aria-label="How to show the map"
				>
					{ [ '2D', '3D' ].map( ( name ) => (
						<button
							key={ name }
							type="button"
							aria-pressed={ ( name === '3D' ) === is3d }
							disabled={ ! current }
							onClick={ () => changeIs3d( name === '3D' ) }
						>
							{ name }
						</button>
					) ) }
				</div>
			</header>

			{ message && (
				<p className={ styles.message } role="status">
					{ message }
				</p>
			) }

			{ ! message && is3d && (
				<Map3d map={ current } renderNode={ renderNode } />
			) }
			{ ! message && ! is3d && (
				<FlatMap
					ref={ flatRef }
					map={ current }
					renderNode={ renderNode }
					onMove={ ( nodes ) =>
						changeView( {
							...current,
							nodes,
							from: null,
							latest: null,
						} )
					}
				/>
			) }
		</div>
	);
}
