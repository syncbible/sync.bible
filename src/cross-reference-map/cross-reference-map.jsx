// External
import classnames from 'classnames';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	getAllLinks,
	getBookSpans,
	getLinks,
	getPassageAddress,
	getVerseName,
	readMapAddress,
} from '../lib/cross-reference-map.js';
import { getMapSearch } from '../lib/cross-reference-map-address.js';
import { getReferencePosition } from '../lib/cross-references.js';
import AllArcs from './all-arcs.jsx';
import Arcs from './arcs.jsx';
import styles from './styles.module.scss';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

// Every link in the Bible, by which testaments it's in.
const groupLinks = ( links ) => [
	{
		title: 'Within the Old Testament',
		className: styles.old,
		color: '--old',
		links: links.filter( ( { to } ) => to < NEW_TESTAMENT ),
	},
	{
		title: 'Within the New Testament',
		className: styles.new,
		color: '--new',
		links: links.filter( ( { from } ) => from >= NEW_TESTAMENT ),
	},
	{
		title: 'Between the testaments',
		className: styles.between,
		color: '--between',
		links: links.filter(
			( { from, to } ) => from < NEW_TESTAMENT && to >= NEW_TESTAMENT
		),
	},
];

export default function CrossReferenceMap() {
	const [ search, setSearch ] = useState( window.location.search );
	const { reference, versions, isAll } = useMemo(
		() => readMapAddress( search ),
		[ search ]
	);
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// The link that's hovered or focused, in the arcs or the list.
	const [ active, setActive ] = useState( null );
	const verseRef = useRef();
	const name = reference && getVerseName( reference );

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
		document.title = [
			isAll ? 'The whole Bible' : name,
			'Cross reference map',
			'sync.bible',
		]
			.filter( Boolean )
			.join( ' · ' );
	}, [ isAll, name ] );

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
		// The link that was clicked goes, so don't lose the keyboard's place.
		verseRef.current.focus();
	};

	const links = useMemo(
		() => data && reference && ! isAll && getLinks( reference, data ),
		[ data, reference, isAll ]
	);
	const groups = useMemo(
		() => data && isAll && groupLinks( getAllLinks( data ) ),
		[ data, isAll ]
	);
	const count = groups
		? groups.reduce( ( total, group ) => total + group.links.length, 0 )
		: links?.length;

	const getMessage = () => {
		if ( ! reference && ! isAll ) {
			return 'Choose a verse number in sync.bible, then Cross reference map, to see where it’s linked to.';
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

	const renderList = ( title, className, listed ) =>
		listed.length > 0 && (
			<section className={ className }>
				<h2>
					<span className={ styles.swatch } />
					{ title } ({ listed.length })
				</h2>
				<ul>
					{ listed.map( ( link ) => (
						<li key={ link.id }>
							<a
								href={ getMapSearch( link.reference, versions ) }
								className={ classnames(
									active === link.id && styles.active
								) }
								onPointerEnter={ () => setActive( link.id ) }
								onPointerLeave={ () => setActive( null ) }
								onFocus={ () => setActive( link.id ) }
								onBlur={ () => setActive( null ) }
								onClick={ onGo }
							>
								{ getVerseName( link.reference ) }
							</a>
						</li>
					) ) }
				</ul>
			</section>
		);

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<h1 className={ styles.title }>Cross reference map</h1>
				{ isAll && <span>The whole Bible</span> }
				{ reference && ! isAll && (
					<a
						ref={ verseRef }
						className={ styles.verse }
						href={ getPassageAddress( reference, versions ) }
						title="Open in sync.bible"
					>
						{ name }
					</a>
				) }
				{ ( reference || ! isAll ) && (
					<button
						type="button"
						className={ styles.button }
						onClick={ () =>
							go( getMapSearch( reference, versions, ! isAll ) )
						}
					>
						{ isAll ? `Show ${ name }` : 'Show all' }
					</button>
				) }
				{ count > 0 && (
					<span className={ styles.count }>
						{ count.toLocaleString( 'en' ) }{ ' ' }
						{ count === 1 ? 'reference' : 'references' }
					</span>
				) }
			</header>
			{ message && <p className={ styles.message }>{ message }</p> }
			{ links?.length > 0 && (
				<>
					<Arcs
						links={ links }
						position={ getReferencePosition( reference ) }
						versions={ versions }
						active={ active }
						setActive={ setActive }
						onGo={ onGo }
					/>
					{ /* Also the key to the arcs' colours. */ }
					<div key={ search } className={ styles.lists }>
						{ renderList(
							'Old Testament',
							styles.old,
							links.filter(
								( { position } ) => position < NEW_TESTAMENT
							)
						) }
						{ renderList(
							'New Testament',
							styles.new,
							links.filter(
								( { position } ) => position >= NEW_TESTAMENT
							)
						) }
					</div>
				</>
			) }
			{ groups && (
				<>
					<AllArcs groups={ groups } />
					<ul className={ styles.key }>
						{ groups.map( ( group ) => (
							<li
								key={ group.color }
								className={ group.className }
							>
								<span className={ styles.swatch } />
								{ group.title } (
								{ group.links.length.toLocaleString( 'en' ) })
							</li>
						) ) }
					</ul>
				</>
			) }
		</div>
	);
}
