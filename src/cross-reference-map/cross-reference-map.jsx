// External
import classnames from 'classnames';
import { useEffect, useMemo, useState } from 'react';

// Internal
import {
	getBookSpans,
	getLinks,
	getPassageAddress,
	getVerseName,
	readMapAddress,
} from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import Arcs from './arcs.jsx';
import styles from './styles.module.scss';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

export default function CrossReferenceMap() {
	const [ { reference, versions } ] = useState( () =>
		readMapAddress( window.location.search )
	);
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// The link that's hovered or focused, in the arcs or the list.
	const [ active, setActive ] = useState( null );
	const name = reference && getVerseName( reference );

	useEffect( () => {
		if ( ! name ) {
			return;
		}
		document.title = `${ name } · Cross reference map · sync.bible`;
		fetch( '../data/crossReferences.json' )
			.then( ( response ) => {
				if ( ! response.ok ) {
					throw new Error();
				}
				return response.json();
			} )
			.then( setData )
			.catch( () => setError( "Couldn't load the cross references" ) );
	}, [ name ] );

	const links = useMemo(
		() => data && getLinks( reference, data ),
		[ data, reference ]
	);

	const getMessage = () => {
		if ( ! reference ) {
			return 'Choose a verse number in sync.bible, then Cross reference map, to see where it’s linked to.';
		}
		if ( error ) {
			return error;
		}
		if ( ! links ) {
			return 'Loading…';
		}
		return links.length ? null : 'No cross references';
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
								href={ getPassageAddress(
									link.reference,
									versions
								) }
								className={ classnames(
									active === link.id && styles.active
								) }
								onPointerEnter={ () => setActive( link.id ) }
								onPointerLeave={ () => setActive( null ) }
								onFocus={ () => setActive( link.id ) }
								onBlur={ () => setActive( null ) }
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
				{ reference && (
					<a href={ getPassageAddress( reference, versions ) }>
						{ name }
					</a>
				) }
				{ links?.length > 0 && (
					<span className={ styles.count }>
						{ links.length }{ ' ' }
						{ links.length === 1 ? 'reference' : 'references' }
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
					/>
					{ /* Also the key to the arcs' colours. */ }
					<div className={ styles.lists }>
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
		</div>
	);
}
