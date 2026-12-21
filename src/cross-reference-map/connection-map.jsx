// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Internal
import {
	getBookSpans,
	getReferenceAt,
	getVerseLinks,
	getVerseName,
	VERSE_COUNT,
} from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../lib/cross-references.js';
import { FIRST_VERSES } from '../lib/map-address.js';
import {
	getBibleWords,
	getNearMeetings,
	getPassageLinks,
	getPassageRuns,
	getRangeName,
	widen,
} from '../lib/passages.js';
import { getWordIndex } from '../lib/shared-words.js';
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
// The widest arc, for an open verse's strongest link to a passage.
const WIDEST = 6;
// How many of the words that link a passage the list shows.
const LISTED_WORDS = 5;

// Such as John 3:14–18, for the verses from start to before end.
const getRunName = ( { start, end } ) => {
	const first = getReferenceAt( start );
	return getRangeName(
		getVerseName( first ),
		first,
		getReferenceAt( end - 1 )
	);
};

// A verse's id on the map, such as John.3.16, as { book, chapter, verse }.
const toReference = ( id ) => {
	const [ book, chapter, verse ] = id.split( '.' );
	return { book, chapter: Number( chapter ), verse: Number( verse ) };
};

/**
 * Every verse in the Bible around a circle or along a line, with what's open
 * linked to other verses: the open verses' cross references, the passages that
 * share their words, nearby verses' included, and the open words linked to
 * where they're used.
 */
export default function ConnectionMap( {
	data,
	opened,
	links,
	context,
	strength,
	families,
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
	useEffect( () => setActive( null ), [ opened, links, context, strength ] );

	const referenceLinks = useMemo(
		() =>
			hasReferences && crossReferences
				? getVerseLinks( references, crossReferences )
				: { arcs: [], listed: [] },
		[ hasReferences, crossReferences, references ]
	);
	const bible = useMemo(
		() =>
			getBibleWords(
				getWordIndex( data.text ),
				VERSE_COUNT,
				getBookSpans(),
				families
			),
		[ data, families ]
	);
	// Each open verse's passages, linked by the words they share.
	const passageLinks = useMemo(
		() =>
			hasWords
				? getPassageLinks( positions, context, strength, bible )
				: [],
		[ hasWords, positions, context, strength, bible ]
	);
	// As arcs, a list and the open verses' words that make them.
	const shared = useMemo( () => {
		const passages = passageLinks.flatMap(
			( { source, passages: found } ) =>
				found.map( ( passage ) => ( { ...passage, source } ) )
		);
		// The words, most to least, by how much they add to the links.
		const weights = new Map();
		passages.forEach( ( { connections } ) =>
			connections.forEach( ( { sourceStrongs, weight } ) =>
				weights.set(
					sourceStrongs,
					( weights.get( sourceStrongs ) || 0 ) + weight
				)
			)
		);
		const getWords = ( connections ) => [
			...new Set(
				connections.map( ( { sourceStrongs } ) => sourceStrongs )
			),
		];
		return {
			words: [ ...weights.keys() ]
				.sort( ( a, b ) => weights.get( b ) - weights.get( a ) )
				.map( ( strongs ) => ( {
					strongs,
					count: bible.versesWith( strongs ).length,
				} ) ),
			// Weakest first, so the strongest are drawn on top.
			arcs: passages
				.map( ( passage ) => ( {
					// Apart from a cross reference between the same verses.
					id: `passage ${ passage.id }`,
					from: passage.source,
					to: passage.position,
					reference: getReferenceAt( passage.position ),
					share: passage.share,
					width: Math.max( 1, WIDEST * passage.share ** 2 ),
					color: getColor( passage.connections[ 0 ].sourceStrongs ),
					words: getWords( passage.connections ),
					label: getRunName( passage ),
				} ) )
				.sort( ( a, b ) => a.share - b.share ),
			listed: passages.map( ( passage ) => ( {
				reference: getReferenceAt( passage.position ),
				position: passage.position,
				name: getRunName( passage ),
				// The ones that add most, so the name has room.
				words: getWords( passage.connections ).slice( 0, LISTED_WORDS ),
			} ) ),
		};
	}, [ passageLinks, bible, getColor ] );
	// The open words are always linked to their verses: the switches are for
	// the open verses.
	const wordLines = useMemo(
		() => getWordLines( words, data.text ),
		[ words, data ]
	);

	const arcs = useMemo(
		() => [
			...referenceLinks.arcs.map( ( arc ) => ( {
				...arc,
				color: REFERENCE_COLOR,
			} ) ),
			...shared.arcs,
		],
		[ referenceLinks, shared ]
	);
	// The passages among some verses, for the Venn view.
	const getVennRuns = useCallback(
		( positions ) => getPassageRuns( positions, bible ),
		[ bible ]
	);
	// For the Venn view, each open word's verses, in the order they're open,
	// with its name and colour.
	const vennSets = useMemo(
		() =>
			isVenn
				? getVennSets( words, wordLines.lines ).map( ( set ) => ( {
						...set,
						// With the verses near where it's used.
						positions: widen( set.positions, context, bible ),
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
		[ isVenn, words, data, wordLines, getColor, context, bible ]
	);
	// A link a word makes is named by its verse and the word.
	const nameLink = ( verseName, strongs ) =>
		getLinkName( verseName, strongs, data.dictionary, data.usualEnglish );

	// Every verse that's linked to, once, with whether it's a cross reference
	// and the words that link to it.
	const listed = useMemo( () => {
		const verses = new Map();
		const add = ( { reference, position, name } ) => {
			if ( ! verses.has( position ) ) {
				verses.set( position, {
					reference,
					position,
					isReference: false,
					words: [],
				} );
			}
			const found = verses.get( position );
			// A passage is named by its verses.
			found.name = found.name || name;
			return found;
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

	// Where two or more of the open words are used near each other.
	const meetings = useMemo(
		() => getNearMeetings( wordLines.lines, context, bible ),
		[ wordLines, context, bible ]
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
			At least
			<input
				type="range"
				min={ 1 }
				max={ 100 }
				step={ 1 }
				value={ strength }
				// Each step replaces the last, so Back doesn't go through them
				// all.
				onChange={ ( event ) =>
					go( { strength: Number( event.target.value ) }, null, true )
				}
			/>
			<span className={ styles.sliderValue }>
				{ strength }% of the strongest
			</span>
		</label>
	);

	// The open verses' words, which link them to the verses that share them.
	// Clicking one adds it to the map, or takes it off if it's on it.
	const wordKey = shared.words.length > 0 && (
		<ul className={ styles.wordKey } aria-label="Words">
			{ shared.words.map( ( { strongs, count: verses } ) => (
				<li
					key={ strongs }
					className={ classnames(
						active?.strongs === strongs && styles.active
					) }
					onPointerEnter={ () => setActive( { strongs } ) }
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
						onFocus={ () => setActive( { strongs } ) }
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
							name,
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
									{ name || getVerseName( reference ) }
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
							getRuns={ getVennRuns }
							getRunName={ getRunName }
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
								meetings={ meetings }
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
	// How many verses either side of a verse count as near it.
	context: PropTypes.number.isRequired,
	// The weakest link from an open verse to a passage to draw, as a
	// percentage of its strongest.
	strength: PropTypes.number.isRequired,
	// strongsObjectWithFamilies, for links made by words of the same family.
	families: PropTypes.object,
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
