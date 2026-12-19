// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import storage from 'redux-persist-indexeddb-storage';

// Internal
import { getBookSpans, getVerseName } from '../lib/cross-reference-map.js';
import { getMapSearch } from '../lib/cross-reference-map-address.js';
import { getReferencePosition } from '../lib/cross-references.js';
import { getWordColor, getWordLines } from '../lib/word-map.js';
import styles from './styles.module.scss';
import WordBox from './word-box.jsx';
import WordLines from './word-lines.jsx';
import Words from './words.jsx';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

const fetchJson = async ( path ) => {
	const response = await fetch( `../${ path }.json` );
	if ( ! response.ok ) {
		throw new Error();
	}
	return response.json();
};

// How the main app colours words: 'family', or by number. Its settings are
// kept in the browser by redux-persist, each part as JSON in JSON.
const readHighlightSetting = async () => {
	try {
		const saved = await storage( 'syncbible' ).getItem( 'persist:primary' );
		return JSON.parse( JSON.parse( saved ).settings ).highlightWordsWith;
	} catch {
		return null;
	}
};

/** The words in the middle of the circle, with a line to each of their verses. */
export default function WordMap( {
	top,
	references,
	versions,
	words: wordsInAddress,
	isCircle,
	circleButton,
	go,
	onGo,
} ) {
	const [ text, setText ] = useState( null );
	const [ dictionary, setDictionary ] = useState( null );
	const [ families, setFamilies ] = useState( null );
	const [ highlightWordsWith, setHighlightWordsWith ] = useState( null );
	const [ error, setError ] = useState( null );
	// What's hovered or focused: { line }, { strongs } or { position }.
	const [ active, setActive ] = useState( null );
	const inputRef = useRef();

	useEffect( () => {
		fetchJson( 'bibles/original' )
			.then( ( original ) => setText( original.books ) )
			.catch( () =>
				setError( "Couldn't load the Hebrew and Greek text" )
			);
		fetchJson( 'data/strongsDictionary' )
			.then( setDictionary )
			.catch( () => setError( "Couldn't load Strong's dictionary" ) );
		// Only for colours and the order of English matches, so it can do
		// without.
		fetchJson( 'data/strongsObjectWithFamilies' )
			.then( setFamilies )
			.catch( () => {} );
		readHighlightSetting().then( setHighlightWordsWith );
	}, [] );

	// Without any that aren't in Strong's.
	const words = useMemo(
		() =>
			dictionary
				? wordsInAddress.filter( ( strongs ) => dictionary[ strongs ] )
				: wordsInAddress,
		[ wordsInAddress, dictionary ]
	);

	useEffect( () => {
		document.title = [ words.join( ', ' ), 'Words', 'sync.bible' ]
			.filter( Boolean )
			.join( ' · ' );
	}, [ words ] );

	// Back and forward.
	useEffect( () => setActive( null ), [ wordsInAddress ] );

	const getColor = useCallback(
		( strongs ) => getWordColor( strongs, highlightWordsWith, families ),
		[ highlightWordsWith, families ]
	);

	const found = useMemo(
		() => ( text ? getWordLines( words, text ) : null ),
		[ text, words ]
	);

	const getSearch = ( newWords ) =>
		getMapSearch( references, versions, false, {
			words: newWords,
			isWords: true,
		} );
	// The cross references of a verse, added to the verses already there.
	const getVersesSearch = ( reference ) => {
		const position = getReferencePosition( reference );
		const isThere = references.some(
			( other ) => getReferencePosition( other ) === position
		);
		return getMapSearch(
			isThere ? references : [ ...references, reference ],
			versions,
			false,
			{ words, isWords: false }
		);
	};

	const getMessage = () => {
		if ( ! words.length ) {
			return 'Add a word above to see the verses it’s in.';
		}
		if ( error ) {
			return error;
		}
		if ( ! found ) {
			return 'Loading…';
		}
		return found.verses.length ? null : 'Not in the Hebrew and Greek text';
	};
	const message = getMessage();
	const count = found?.verses.length;

	const renderList = ( title, listed ) =>
		listed.length > 0 && (
			<section>
				<h2>
					{ title } ({ listed.length.toLocaleString( 'en' ) })
				</h2>
				<ul>
					{ listed.map(
						( { reference, position, words: inVerse } ) => (
							<li key={ position }>
								<a
									href={ getVersesSearch( reference ) }
									title="Show its cross references"
									className={ classnames(
										active?.position === position &&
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
								</a>
							</li>
						)
					) }
				</ul>
			</section>
		);

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				{ top }
				<WordBox
					inputRef={ inputRef }
					dictionary={ dictionary }
					families={ families }
					getColor={ getColor }
					onAdd={ ( strongs ) =>
						go(
							getSearch(
								words.includes( strongs )
									? words
									: [ ...words, strongs ]
							)
						)
					}
				/>
				{ words.length > 0 && (
					<Words
						words={ words }
						dictionary={ dictionary }
						getColor={ getColor }
						inputRef={ inputRef }
						setActive={ setActive }
						onRemove={ ( strongs ) =>
							go(
								getSearch(
									words.filter( ( word ) => word !== strongs )
								)
							)
						}
					/>
				) }
				{ count > 0 && circleButton }
				{ count > 0 && (
					<span className={ styles.count }>
						{ count.toLocaleString( 'en' ) }{ ' ' }
						{ count === 1 ? 'verse' : 'verses' }
					</span>
				) }
			</header>
			{ message && <p className={ styles.message }>{ message }</p> }
			{ count > 0 && (
				<div
					className={ classnames(
						styles.map,
						isCircle && styles.circleMap
					) }
				>
					<WordLines
						words={ words }
						lines={ found.lines }
						verses={ found.verses }
						dictionary={ dictionary }
						getColor={ getColor }
						isCircle={ isCircle }
						active={ active }
						setActive={ setActive }
						onChoose={ ( reference ) =>
							go( getVersesSearch( reference ) )
						}
					/>
					<div className={ styles.lists }>
						{ renderList(
							'Old Testament',
							found.verses.filter(
								( verse ) => verse.position < NEW_TESTAMENT
							)
						) }
						{ renderList(
							'New Testament',
							found.verses.filter(
								( verse ) => verse.position >= NEW_TESTAMENT
							)
						) }
					</div>
				</div>
			) }
		</div>
	);
}

WordMap.propTypes = {
	// The start of the header: the name and the choice of view.
	top: PropTypes.node.isRequired,
	// The verses on the other view, to keep.
	references: PropTypes.array.isRequired,
	versions: PropTypes.arrayOf( PropTypes.string ).isRequired,
	words: PropTypes.arrayOf( PropTypes.string ).isRequired,
	isCircle: PropTypes.bool.isRequired,
	// To switch between a circle and a line.
	circleButton: PropTypes.node.isRequired,
	// Goes to another address of the map.
	go: PropTypes.func.isRequired,
	// For the click on a link to another address of the map.
	onGo: PropTypes.func.isRequired,
};
