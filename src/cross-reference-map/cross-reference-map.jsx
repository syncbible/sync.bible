// External
import classnames from 'classnames';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	getAllLinks,
	getBookSpans,
	getVerseLinks,
	getVerseName,
	readMapAddress,
} from '../lib/cross-reference-map.js';
import { getMapSearch } from '../lib/cross-reference-map-address.js';
import { getReferencePosition } from '../lib/cross-references.js';
import {
	getLinkColor,
	STOPS,
	toCssColor,
	WITHIN_BOOK,
} from '../lib/link-color.js';
import AddBox from './add-box.jsx';
import AllArcs from './all-arcs.jsx';
import Arcs from './arcs.jsx';
import styles from './styles.module.scss';
import Verses from './verses.jsx';
import WordMap from './word-map.jsx';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

const GRADIENT = `linear-gradient( to right, ${ STOPS.map(
	( { share, color } ) => `${ toCssColor( color ) } ${ share * 100 }%`
).join( ', ' ) } )`;

// What the links' colours mean.
const colorKey = (
	<p className={ styles.key }>
		<span>
			<span
				className={ styles.swatch }
				style={ { '--link': toCssColor( WITHIN_BOOK ) } }
			/>
			Within a book
		</span>
		<span>
			Between books: near
			<span
				className={ styles.gradient }
				style={ { background: GRADIENT } }
			/>
			far
		</span>
	</p>
);

export default function CrossReferenceMap() {
	const [ search, setSearch ] = useState( window.location.search );
	const { references, versions, isAll, words, isWords } = useMemo(
		() => readMapAddress( search ),
		[ search ]
	);
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// What's hovered or focused: { arc }, the id of a link, or { position }, a
	// verse and all the links to it. Null for nothing.
	const [ active, setActive ] = useState( null );
	const [ isCircle, setIsCircle ] = useState( true );
	const inputRef = useRef();
	const names = references.map( getVerseName ).join( ', ' );
	const positions = useMemo(
		() => references.map( getReferencePosition ),
		[ references ]
	);

	useEffect( () => {
		fetch( '../data/crossReferences.json' )
			.then( ( response ) => {
				if ( ! response.ok ) {
					throw new Error();
				}
				return response.json();
			} )
			.then( setData )
			.catch( () => setError( "Couldn't load the cross references" ) );
	}, [] );

	useEffect( () => {
		// The words set their own.
		if ( isWords ) {
			return;
		}
		document.title = [
			isAll ? 'The whole Bible' : names,
			'Cross reference map',
			'sync.bible',
		]
			.filter( Boolean )
			.join( ' · ' );
	}, [ isAll, names, isWords ] );

	// Back and forward.
	useEffect( () => {
		const onPopState = () => {
			setActive( null );
			setSearch( window.location.search );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const go = ( newSearch ) => {
		window.history.pushState( null, '', newSearch );
		setActive( null );
		setSearch( newSearch );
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
		go( event.currentTarget.getAttribute( 'href' ) );
	};

	// The words are kept for when they're shown again.
	const keepWords = { words, isWords: false };
	const isOnMap = ( position ) => positions.includes( position );
	const getSearchWith = ( reference ) =>
		getMapSearch(
			[ ...references, reference ],
			versions,
			false,
			keepWords
		);
	const getSearchWithout = ( position ) =>
		getMapSearch(
			references.filter(
				( _, index ) => positions[ index ] !== position
			),
			versions,
			false,
			keepWords
		);
	const onAdd = ( reference ) =>
		go(
			isOnMap( getReferencePosition( reference ) )
				? getMapSearch( references, versions, false, keepWords )
				: getSearchWith( reference )
		);

	const top = (
		<>
			<a className={ styles.home } href="../" title="sync.bible">
				<img src="../syncbible.svg" alt="sync.bible" />
			</a>
			<h1 className={ styles.title }>Cross reference map</h1>
			<nav className={ styles.views } aria-label="View">
				{ [
					[ 'Verses', false ],
					[ 'Words', true ],
				].map( ( [ label, isWordsView ] ) => (
					<a
						key={ label }
						href={ getMapSearch( references, versions, false, {
							words,
							isWords: isWordsView,
						} ) }
						aria-current={
							isWordsView === isWords ? 'page' : undefined
						}
						onClick={ onGo }
					>
						{ label }
					</a>
				) ) }
			</nav>
		</>
	);
	const circleButton = (
		<button
			type="button"
			className={ styles.button }
			onClick={ () => setIsCircle( ! isCircle ) }
		>
			{ isCircle ? 'Use a line' : 'Use a circle' }
		</button>
	);

	const links = useMemo(
		() => ( data && ! isAll ? getVerseLinks( references, data ) : null ),
		[ data, references, isAll ]
	);
	const allLinks = useMemo(
		() => data && isAll && getAllLinks( data ),
		[ data, isAll ]
	);
	const count = ( allLinks || links?.listed )?.length;

	const getMessage = () => {
		if ( ! references.length && ! isAll ) {
			return 'Add a verse above to see where it’s linked to.';
		}
		if ( error ) {
			return error;
		}
		if ( ! data ) {
			return 'Loading…';
		}
		return count ? null : 'No cross references';
	};
	const message = getMessage();
	const activeArc =
		active?.arc && links.arcs.find( ( { id } ) => id === active.arc );

	let showLabel = 'Show all';
	if ( isAll ) {
		showLabel = `Show ${
			references.length === 1 ? names : `${ references.length } verses`
		}`;
	}

	const renderList = ( title, listed ) =>
		listed.length > 0 && (
			<section>
				<h2>
					{ title } ({ listed.length })
				</h2>
				<ul>
					{ listed.map( ( { reference, position, from } ) => (
						<li key={ position }>
							<a
								href={
									isOnMap( position )
										? getSearchWithout( position )
										: getSearchWith( reference )
								}
								title={
									isOnMap( position )
										? 'Remove from the map'
										: 'Add to the map'
								}
								className={ classnames(
									( active?.position === position ||
										activeArc?.from === position ||
										activeArc?.to === position ) &&
										styles.active
								) }
								onPointerEnter={ () =>
									setActive( { position } )
								}
								onPointerLeave={ () => setActive( null ) }
								onFocus={ () => setActive( { position } ) }
								onBlur={ () => setActive( null ) }
								onClick={ onGo }
							>
								{ /* One for each verse it's linked to. */ }
								{ from.map( ( other ) => (
									<span
										key={ other }
										className={ styles.swatch }
										style={ {
											'--link': toCssColor(
												getLinkColor( other, position )
											),
										} }
									/>
								) ) }
								{ getVerseName( reference ) }
								{ isOnMap( position ) && ' ✓' }
							</a>
						</li>
					) ) }
				</ul>
			</section>
		);

	if ( isWords ) {
		return (
			<WordMap
				top={ top }
				references={ references }
				versions={ versions }
				words={ words }
				isCircle={ isCircle }
				circleButton={ circleButton }
				go={ go }
				onGo={ onGo }
			/>
		);
	}

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				{ top }
				{ isAll && <span>The whole Bible</span> }
				<AddBox inputRef={ inputRef } onAdd={ onAdd } />
				{ references.length > 0 && ! isAll && (
					<Verses
						references={ references }
						versions={ versions }
						inputRef={ inputRef }
						setActive={ setActive }
						onRemove={ ( reference ) =>
							go(
								getSearchWithout(
									getReferencePosition( reference )
								)
							)
						}
					/>
				) }
				{ ( references.length > 0 || ! isAll ) && (
					<button
						type="button"
						className={ styles.button }
						onClick={ () =>
							go(
								getMapSearch(
									references,
									versions,
									! isAll,
									keepWords
								)
							)
						}
					>
						{ showLabel }
					</button>
				) }
				{ count > 0 && circleButton }
				{ count > 0 && (
					<span className={ styles.count }>
						{ count.toLocaleString( 'en' ) }{ ' ' }
						{ count === 1 ? 'reference' : 'references' }
					</span>
				) }
			</header>
			{ message && <p className={ styles.message }>{ message }</p> }
			{ links?.listed.length > 0 && (
				<div
					className={ classnames(
						styles.map,
						isCircle && styles.circleMap
					) }
				>
					<Arcs
						arcs={ links.arcs }
						listed={ links.listed }
						positions={ positions }
						isCircle={ isCircle }
						getSearchWith={ getSearchWith }
						active={ active }
						setActive={ setActive }
						onGo={ onGo }
					/>
					<div className={ styles.lists }>
						{ colorKey }
						{ renderList(
							'Old Testament',
							links.listed.filter(
								( link ) => link.position < NEW_TESTAMENT
							)
						) }
						{ renderList(
							'New Testament',
							links.listed.filter(
								( link ) => link.position >= NEW_TESTAMENT
							)
						) }
					</div>
				</div>
			) }
			{ allLinks && (
				<>
					<AllArcs
						key={ isCircle }
						links={ allLinks }
						isCircle={ isCircle }
					/>
					{ colorKey }
				</>
			) }
		</div>
	);
}
