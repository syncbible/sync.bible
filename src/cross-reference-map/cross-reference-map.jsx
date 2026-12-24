// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Internal
import {
	getAllLinks,
	getBookSpans,
	getVerseLinks,
	getVerseName,
} from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import {
	getLinkColor,
	STOPS,
	toCssColor,
	WITHIN_BOOK,
} from '../lib/link-color.js';
import { FIRST_VERSES } from '../lib/map-address.js';
import { getVerseId } from '../lib/verse-map.js';
import { isStrongs } from '../lib/word.js';
import AllArcs from './all-arcs.jsx';
import Arcs from './arcs.jsx';
import styles from './styles.module.scss';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

// A verse's id on the map, such as John.3.16, as { book, chapter, verse }.
const toReference = ( id ) => {
	const [ book, chapter, verse ] = id.split( '.' );
	return { book, chapter: Number( chapter ), verse: Number( verse ) };
};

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

/** The cross references of the open verses, or of the whole Bible. */
export default function CrossReferenceMap( {
	opened,
	isAll,
	isCircle,
	controls,
	setCorner,
	getHref,
	go,
	onGo,
} ) {
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	// What's hovered or focused: { arc }, the id of a link, or { position }, a
	// verse and all the links to it. Null for nothing.
	const [ active, setActive ] = useState( null );
	const references = useMemo(
		() =>
			opened
				.filter( ( { id } ) => ! isStrongs( id ) )
				.map( ( { id } ) => toReference( id ) ),
		[ opened ]
	);
	const names = references.map( getVerseName ).join( ', ' );
	const positions = useMemo(
		() =>
			references
				.map( getReferencePosition )
				// A few verses aren't in the list of verses.
				.filter( ( position ) => position >= 0 ),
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

	// Back and forward.
	useEffect( () => setActive( null ), [ opened, isAll ] );

	const isOnMap = ( position ) => positions.includes( position );
	const getSearchWith = ( reference ) =>
		getHref( {
			opened: [
				...opened,
				{ id: getVerseId( reference ), limit: FIRST_VERSES },
			],
			isAll: false,
		} );
	const getSearchWithout = ( position ) =>
		getHref( {
			opened: opened.filter(
				( { id } ) =>
					isStrongs( id ) ||
					getReferencePosition( toReference( id ) ) !== position
			),
			isAll: false,
		} );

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

	return (
		<>
			{ controls &&
				createPortal(
					<>
						{ isAll && <span>The whole Bible</span> }
						{ ( references.length > 0 || ! isAll ) && (
							<button
								type="button"
								className={ styles.button }
								onClick={ () => go( { isAll: ! isAll } ) }
							>
								{ showLabel }
							</button>
						) }
						{ count > 0 && (
							<span className={ styles.count }>
								{ count.toLocaleString( 'en' ) }{ ' ' }
								{ count === 1 ? 'reference' : 'references' }
							</span>
						) }
					</>,
					controls
				) }
			{ message && <p className={ styles.message }>{ message }</p> }
			{ links?.listed.length > 0 && (
				<div
					className={ classnames(
						styles.map,
						isCircle && styles.circleMap
					) }
				>
					<div className={ styles.picture }>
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
						<div ref={ setCorner } className={ styles.corner } />
					</div>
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
					<div className={ styles.picture }>
						<AllArcs
							key={ isCircle }
							links={ allLinks }
							isCircle={ isCircle }
						/>
						<div ref={ setCorner } className={ styles.corner } />
					</div>
					{ colorKey }
				</>
			) }
		</>
	);
}

CrossReferenceMap.propTypes = {
	// What's open on the page, as readOpened gives it. Only the verses are
	// shown.
	opened: PropTypes.array.isRequired,
	// Whether to show every cross reference in the Bible.
	isAll: PropTypes.bool.isRequired,
	isCircle: PropTypes.bool.isRequired,
	// Called with where the page puts its switches, at the picture's bottom
	// right.
	setCorner: PropTypes.func,
	// Where in the header to put the button for the whole Bible and the count.
	controls: PropTypes.object,
	// The address of the page with some of it changed.
	getHref: PropTypes.func.isRequired,
	// Goes to the page with some of it changed.
	go: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
