// External
import classnames from 'classnames';
import memoize from 'lodash/memoize.js';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Internal
import { getBookSpans, getVerseName } from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import { FIRST_VERSES, MOST_STOPS } from '../lib/map-address.js';
import { getSharedWordLinks, indexWordVerses } from '../lib/shared-words.js';
import { getVerseId } from '../lib/verse-map.js';
import { getMeetings } from '../lib/word-map.js';
import { isStrongs } from '../lib/word.js';
import Arcs from './arcs.jsx';
import styles from './styles.module.scss';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;
const EVERY_WORD = MOST_STOPS[ MOST_STOPS.length - 1 ];

// It takes a moment, so once for the page, not each time the view is shown.
const getIndex = memoize( indexWordVerses );

// A verse's id on the map, such as John.3.16, as { book, chapter, verse }.
const toReference = ( id ) => {
	const [ book, chapter, verse ] = id.split( '.' );
	return { book, chapter: Number( chapter ), verse: Number( verse ) };
};

/** The open verses, linked to every verse that shares one of their words. */
export default function SharedWordMap( {
	data,
	opened,
	most,
	getColor,
	isCircle,
	controls,
	getHref,
	go,
	onGo,
} ) {
	// What's hovered or focused: { arc }, { position } or { strongs }.
	const [ active, setActive ] = useState( null );
	const references = useMemo(
		() =>
			opened
				.filter( ( { id } ) => ! isStrongs( id ) )
				.map( ( { id } ) => toReference( id ) ),
		[ opened ]
	);
	const positions = useMemo(
		() => references.map( getReferencePosition ),
		[ references ]
	);

	// Back and forward.
	useEffect( () => setActive( null ), [ opened, most ] );

	const links = useMemo( () => {
		const found = getSharedWordLinks(
			references,
			data.text,
			getIndex( data.text ),
			most
		);
		return {
			...found,
			arcs: found.arcs.map( ( arc ) => ( {
				...arc,
				color: getColor( arc.strongs ),
			} ) ),
		};
	}, [ references, data, most, getColor ] );

	// The verses two or more of the words link to.
	const meetings = useMemo( () => getMeetings( links.listed ), [ links ] );

	const isOnMap = ( position ) => positions.includes( position );
	const getSearchWith = ( reference ) =>
		getHref( {
			opened: [
				...opened,
				{ id: getVerseId( reference ), limit: FIRST_VERSES },
			],
		} );
	const getSearchWithout = ( position ) =>
		getHref( {
			opened: opened.filter(
				( { id } ) =>
					isStrongs( id ) ||
					getReferencePosition( toReference( id ) ) !== position
			),
		} );

	const count = links.listed.length;
	const getMessage = () => {
		if ( ! references.length ) {
			return 'Add a verse above to see the verses that share its words.';
		}
		if ( ! links.words.length ) {
			return 'Not in the Hebrew and Greek text';
		}
		if ( ! links.words.some( ( { isShown } ) => isShown ) ) {
			return `Its words are each in more than ${ most.toLocaleString(
				'en'
			) } verses. Move the slider to show them.`;
		}
		return count ? null : 'No other verses share its words';
	};
	const message = getMessage();
	const activeArc =
		active?.arc && links.arcs.find( ( { id } ) => id === active.arc );

	const stop = MOST_STOPS.indexOf( most );
	const slider = (
		<label className={ styles.slider }>
			Words in up to
			<input
				type="range"
				min={ 0 }
				max={ MOST_STOPS.length - 1 }
				step={ 1 }
				value={ stop }
				aria-valuetext={
					most === EVERY_WORD
						? 'Every word'
						: `${ most.toLocaleString( 'en' ) } verses`
				}
				// Each step replaces the last, so Back doesn't go through them
				// all.
				onChange={ ( event ) =>
					go(
						{ most: MOST_STOPS[ Number( event.target.value ) ] },
						null,
						true
					)
				}
			/>
			<span className={ styles.sliderValue }>
				{ most === EVERY_WORD
					? 'any number of verses'
					: `${ most.toLocaleString( 'en' ) } verses` }
			</span>
		</label>
	);

	const wordKey = links.words.length > 0 && (
		<ul className={ styles.wordKey } aria-label="Words">
			{ links.words.map( ( { strongs, count: verses, isShown } ) => (
				<li
					key={ strongs }
					className={ classnames(
						! isShown && styles.hidden,
						active?.strongs === strongs && styles.active
					) }
					onPointerEnter={ () => isShown && setActive( { strongs } ) }
					onPointerLeave={ () => setActive( null ) }
				>
					<span
						className={ styles.swatch }
						style={ { '--link': getColor( strongs ) } }
					/>
					<span className={ styles.lemma }>
						{ data.dictionary[ strongs ]?.lemma }
					</span>
					{ data.usualEnglish[ strongs ] }
					<span className={ styles.number }>
						{ strongs } · { verses.toLocaleString( 'en' ) }
					</span>
				</li>
			) ) }
		</ul>
	);

	const renderList = ( title, listed ) =>
		listed.length > 0 && (
			<section>
				<h2>
					{ title } ({ listed.length.toLocaleString( 'en' ) })
				</h2>
				<ul>
					{ listed.map( ( { reference, position, words } ) => (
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
										activeArc?.to === position ||
										words.includes( active?.strongs ) ) &&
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
								{ words.map( ( strongs ) => (
									<span
										key={ strongs }
										className={ styles.swatch }
										style={ {
											'--link': getColor( strongs ),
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
						{ references.length > 0 && slider }
						{ count > 0 && (
							<span className={ styles.count }>
								{ count.toLocaleString( 'en' ) }{ ' ' }
								{ count === 1 ? 'verse' : 'verses' }
							</span>
						) }
					</>,
					controls
				) }
			{ message && (
				<>
					<p className={ styles.message }>{ message }</p>
					{ wordKey }
				</>
			) }
			{ count > 0 && (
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
						meetings={ meetings }
						isCircle={ isCircle }
						getSearchWith={ getSearchWith }
						active={ active }
						setActive={ setActive }
						onGo={ onGo }
					/>
					<div className={ styles.lists }>
						{ wordKey }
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
		</>
	);
}

SharedWordMap.propTypes = {
	// { text, dictionary, usualEnglish }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it. Only the verses are
	// shown.
	opened: PropTypes.array.isRequired,
	// How many verses a word can be in to be shown: one of MOST_STOPS.
	most: PropTypes.number.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	isCircle: PropTypes.bool.isRequired,
	// Where in the header to put the slider and the count.
	controls: PropTypes.object,
	// The address of the page with some of it changed.
	getHref: PropTypes.func.isRequired,
	// Goes to the page with some of it changed.
	go: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
