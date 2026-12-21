// External
import classnames from 'classnames';
import memoize from 'lodash/memoize.js';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Internal
import {
	getBookSpans,
	getVerseLinks,
	getVerseName,
} from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import {
	FIRST_VERSES,
	getSliderMost,
	getSliderPosition,
	MOST_VERSES,
	SLIDER_STEPS,
} from '../lib/map-address.js';
import { getSharedWordLinks, indexWordVerses } from '../lib/shared-words.js';
import { getVerseId } from '../lib/verse-map.js';
import { getVennSets } from '../lib/venn.js';
import { getLinkName, getWordLines } from '../lib/word-map.js';
import { isStrongs } from '../lib/word.js';
import Arcs from './arcs.jsx';
import VennDiagram from './venn-diagram.jsx';
import styles from './styles.module.scss';
import WordLines, { WORDS_TOP } from './word-lines.jsx';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;
// Cross references are grey, and links made by words are in the word's colour.
const REFERENCE_COLOR = 'var(--color-dimmed)';

// It takes a moment, so once for the page, not each time the view is shown.
const getIndex = memoize( indexWordVerses );

// A verse's id on the map, such as John.3.16, as { book, chapter, verse }.
const toReference = ( id ) => {
	const [ book, chapter, verse ] = id.split( '.' );
	return { book, chapter: Number( chapter ), verse: Number( verse ) };
};

/**
 * Every verse in the Bible around a circle or along a line, with what's open
 * linked to other verses: the open verses' cross references, and links made by
 * words, from the open words to where they're used and from the open verses to
 * the verses that share their words.
 */
export default function ConnectionMap( {
	data,
	opened,
	links,
	most,
	getColor,
	isCircle,
	isVenn = false,
	controls,
	setCorner,
	getHref,
	onGo,
	go,
} ) {
	const [ crossReferences, setCrossReferences ] = useState( null );
	const [ error, setError ] = useState( null );
	// What's hovered or focused: { arc }, { line }, { position } or { strongs }.
	const [ active, setActive ] = useState( null );
	// Over the arcs, for the open words.
	const [ overlay, setOverlay ] = useState( null );
	// The Venn view is only for the open words.
	const hasReferences = ! isVenn && links.includes( 'references' );
	const hasWords = ! isVenn && links.includes( 'words' );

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
	// Without any that aren't in Strong's.
	const words = useMemo(
		() =>
			opened
				.map( ( { id } ) => id )
				.filter( ( id ) => isStrongs( id ) && data.dictionary[ id ] ),
		[ opened, data ]
	);

	useEffect( () => {
		if ( ! hasReferences || crossReferences ) {
			return;
		}
		fetch( '../data/crossReferences.json' )
			.then( ( response ) => {
				if ( ! response.ok ) {
					throw new Error();
				}
				return response.json();
			} )
			.then( setCrossReferences )
			.catch( () => setError( "Couldn't load the cross references" ) );
	}, [ hasReferences, crossReferences ] );

	// Back and forward.
	useEffect( () => setActive( null ), [ opened, links, most ] );

	const referenceLinks = useMemo(
		() =>
			hasReferences && crossReferences
				? getVerseLinks( references, crossReferences )
				: { arcs: [], listed: [] },
		[ hasReferences, crossReferences, references ]
	);
	const shared = useMemo(
		() =>
			hasWords
				? getSharedWordLinks(
						references,
						data.text,
						getIndex( data.text ),
						most
				  )
				: { words: [], arcs: [], listed: [] },
		[ hasWords, references, data, most ]
	);
	// The open words are always linked to their verses: the switches are for
	// the open verses.
	const wordLines = useMemo(
		() => getWordLines( words, data.text ),
		[ words, data ]
	);

	const arcs = useMemo( () => {
		// Clicking a word's arc adds the word, once for each word.
		const wordHrefs = new Map(
			shared.words
				.filter( ( { strongs } ) => ! words.includes( strongs ) )
				.map( ( { strongs } ) => [
					strongs,
					getHref( {
						opened: [
							...opened,
							{ id: strongs, limit: FIRST_VERSES },
						],
					} ),
				] )
		);
		return [
			...referenceLinks.arcs.map( ( arc ) => ( {
				...arc,
				color: REFERENCE_COLOR,
			} ) ),
			...shared.arcs.map( ( arc ) => ( {
				...arc,
				color: getColor( arc.strongs ),
				href: wordHrefs.get( arc.strongs ),
			} ) ),
		];
	}, [ referenceLinks, shared, getColor, words, opened, getHref ] );
	// For the Venn view, each open word's verses, in the order they're open,
	// with its name and colour.
	const vennSets = useMemo(
		() =>
			isVenn
				? getVennSets( words, wordLines.lines ).map( ( set ) => ( {
						...set,
						name: [
							data.dictionary[ set.id ]?.lemma,
							data.usualEnglish[ set.id ],
							set.id,
						]
							.filter( Boolean )
							.join( ' ' ),
						color: getColor( set.id ),
				  } ) )
				: [],
		[ isVenn, words, data, wordLines, getColor ]
	);
	// A link a word makes is named by its verse and the word.
	const nameLink = ( verseName, strongs ) =>
		getLinkName( verseName, strongs, data.dictionary, data.usualEnglish );

	// Every verse that's linked to, once, with whether it's a cross reference
	// and the words that link to it.
	const listed = useMemo( () => {
		const verses = new Map();
		const add = ( { reference, position } ) => {
			if ( ! verses.has( position ) ) {
				verses.set( position, {
					reference,
					position,
					isReference: false,
					words: [],
				} );
			}
			return verses.get( position );
		};
		referenceLinks.listed.forEach( ( verse ) => {
			add( verse ).isReference = true;
		} );
		[ ...shared.listed, ...wordLines.verses ].forEach( ( verse ) => {
			const found = add( verse );
			verse.words.forEach( ( strongs ) => {
				if ( ! found.words.includes( strongs ) ) {
					found.words.push( strongs );
				}
			} );
		} );
		return [ ...verses.values() ].sort(
			( a, b ) => a.position - b.position
		);
	}, [ referenceLinks, shared, wordLines ] );

	// The verses two or more different words link to.
	const meetings = useMemo(
		() =>
			listed
				.filter( ( verse ) => verse.words.length > 1 )
				.map( ( { position } ) => position ),
		[ listed ]
	);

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

	// The Venn view only shows the open words' verses.
	const count = isVenn ? wordLines.verses.length : listed.length;
	const isLoading =
		hasReferences && references.length > 0 && ! crossReferences;
	const getMessage = () => {
		if ( isVenn && ! words.length ) {
			return 'Add a word above to see the verses it’s in.';
		}
		if ( ! references.length && ! words.length ) {
			return 'Add a verse or word above to see what it’s linked to.';
		}
		if ( ! links.length && ! words.length ) {
			return 'Turn on cross references or words to see the verses’ links.';
		}
		if ( error && ! count ) {
			return error;
		}
		if ( isLoading && ! count ) {
			return 'Loading…';
		}
		return count ? null : 'Nothing is linked';
	};
	const message = getMessage();
	const activeArc =
		active?.arc && arcs.find( ( { id } ) => id === active.arc );
	const activeLine =
		active?.line &&
		wordLines.lines.find( ( { id } ) => id === active.line );

	const slider = (
		<label className={ styles.slider }>
			Words in up to
			<input
				type="range"
				min={ 0 }
				max={ SLIDER_STEPS }
				step={ 1 }
				value={ getSliderPosition( most ) }
				aria-valuetext={
					most === MOST_VERSES
						? 'Every word'
						: `${ most.toLocaleString( 'en' ) } verses`
				}
				// Each step replaces the last, so Back doesn't go through them
				// all.
				onChange={ ( event ) =>
					go(
						{
							most: getSliderMost(
								Number( event.target.value ),
								most
							),
						},
						null,
						true
					)
				}
			/>
			<span className={ styles.sliderValue }>
				{ most === MOST_VERSES
					? 'any number of verses'
					: `${ most.toLocaleString( 'en' ) } verses` }
			</span>
		</label>
	);

	// The open verses' words, which link them to the verses that share them.
	// Clicking one adds it to the map, or takes it off if it's on it.
	const wordKey = shared.words.length > 0 && (
		<ul className={ styles.wordKey } aria-label="Words">
			{ shared.words.map( ( { strongs, count: verses, isShown } ) => (
				<li
					key={ strongs }
					className={ classnames(
						! isShown && styles.hidden,
						active?.strongs === strongs && styles.active
					) }
					onPointerEnter={ () => isShown && setActive( { strongs } ) }
					onPointerLeave={ () => setActive( null ) }
				>
					<a
						href={ getHref( {
							opened: words.includes( strongs )
								? opened.filter( ( { id } ) => id !== strongs )
								: [
										...opened,
										{ id: strongs, limit: FIRST_VERSES },
								  ],
						} ) }
						title={
							words.includes( strongs )
								? 'Remove from the map'
								: 'Add to the map'
						}
						onFocus={ () => isShown && setActive( { strongs } ) }
						onBlur={ () => setActive( null ) }
						onClick={ onGo }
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
						{ words.includes( strongs ) && ' ✓' }
					</a>
				</li>
			) ) }
		</ul>
	);

	const isActiveVerse = ( position, inVerse ) =>
		active?.position === position ||
		activeArc?.from === position ||
		activeArc?.to === position ||
		activeLine?.position === position ||
		inVerse.includes( active?.strongs );

	const renderList = ( title, verses ) =>
		verses.length > 0 && (
			<section>
				<h2>
					{ title } ({ verses.length.toLocaleString( 'en' ) })
				</h2>
				<ul>
					{ verses.map(
						( {
							reference,
							position,
							isReference,
							words: inVerse,
						} ) => (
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
										isActiveVerse( position, inVerse ) &&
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
									{ isReference && (
										<span
											className={ styles.swatch }
											style={ {
												'--link': REFERENCE_COLOR,
											} }
										/>
									) }
									{ inVerse.map( ( strongs ) => (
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
						)
					) }
				</ul>
			</section>
		);

	const hasLines = wordLines.lines.length > 0;

	return (
		<>
			{ controls &&
				createPortal(
					<>
						{ hasWords && references.length > 0 && slider }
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
			{ count > 0 && isVenn && (
				<div className={ styles.map }>
					<div className={ styles.picture }>
						<VennDiagram
							sets={ vennSets }
							isOnMap={ isOnMap }
							getSearchWith={ getSearchWith }
							getSearchWithout={ getSearchWithout }
							onGo={ onGo }
						/>
						<div ref={ setCorner } className={ styles.corner } />
					</div>
				</div>
			) }
			{ count > 0 && ! isVenn && (
				<div
					className={ classnames(
						styles.map,
						isCircle && styles.circleMap
					) }
				>
					<div className={ styles.picture }>
						{ hasLines && (
							<WordLines
								words={ words }
								lines={ wordLines.lines }
								verses={ wordLines.verses }
								dictionary={ data.dictionary }
								nameLink={ nameLink }
								getColor={ getColor }
								isCircle={ isCircle }
								isUnder={ true }
								overlay={ overlay }
								active={ active }
								setActive={ setActive }
								onChoose={ ( reference ) =>
									go( {
										opened: [
											...opened,
											{
												id: getVerseId( reference ),
												limit: FIRST_VERSES,
											},
										],
									} )
								}
							/>
						) }
						<Arcs
							arcs={ arcs }
							listed={ listed }
							positions={ positions }
							meetings={ meetings }
							isCircle={ isCircle }
							isOver={ hasLines }
							top={ hasLines ? WORDS_TOP : undefined }
							getSearchWith={ getSearchWith }
							nameLink={ nameLink }
							active={ active }
							setActive={ setActive }
							onGo={ onGo }
						/>
						{ hasLines && (
							<svg
								ref={ setOverlay }
								className={ classnames(
									styles.arcs,
									styles.under,
									styles.overlay
								) }
								aria-hidden="true"
							/>
						) }
						<div ref={ setCorner } className={ styles.corner } />
					</div>
					<div className={ styles.lists }>
						{ wordKey }
						{ renderList(
							'Old Testament',
							listed.filter(
								( verse ) => verse.position < NEW_TESTAMENT
							)
						) }
						{ renderList(
							'New Testament',
							listed.filter(
								( verse ) => verse.position >= NEW_TESTAMENT
							)
						) }
					</div>
				</div>
			) }
		</>
	);
}

ConnectionMap.propTypes = {
	// { text, dictionary, usualEnglish }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it.
	opened: PropTypes.array.isRequired,
	// Which kinds of links to draw: 'references' and 'words'.
	links: PropTypes.arrayOf( PropTypes.string ).isRequired,
	// How many verses a word can be in for its links between verses to be
	// drawn: from 1 to MOST_VERSES.
	most: PropTypes.number.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	isCircle: PropTypes.bool.isRequired,
	// Whether to draw an Euler diagram of the open words' verses instead.
	isVenn: PropTypes.bool,
	// Where in the header to put the slider and the count.
	controls: PropTypes.object,
	// Called with where the page puts its switches, at the picture's bottom
	// right.
	setCorner: PropTypes.func,
	// The address of the page with some of it changed.
	getHref: PropTypes.func.isRequired,
	// Goes to the page with some of it changed.
	go: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
