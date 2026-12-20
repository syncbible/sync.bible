// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Internal
import { getBookSpans, getVerseName } from '../lib/cross-reference-map.js';
import { FIRST_VERSES } from '../lib/map-address.js';
import { getVerseId } from '../lib/verse-map.js';
import { getWordLines } from '../lib/word-map.js';
import { isStrongs } from '../lib/word.js';
import styles from './styles.module.scss';
import WordLines from './word-lines.jsx';

const NEW_TESTAMENT = getBookSpans().find( ( { isNew } ) => isNew ).start;

/** The words in the middle of the circle, with a line to each of their verses. */
export default function WordMap( {
	data,
	opened,
	getColor,
	isCircle,
	controls,
	getHref,
	go,
	onGo,
} ) {
	// What's hovered or focused: { line }, { strongs } or { position }.
	const [ active, setActive ] = useState( null );

	// Without any that aren't in Strong's.
	const words = useMemo(
		() =>
			opened
				.map( ( { id } ) => id )
				.filter( ( id ) => isStrongs( id ) && data.dictionary[ id ] ),
		[ opened, data ]
	);

	// Back and forward.
	useEffect( () => setActive( null ), [ opened ] );

	const found = useMemo(
		() => getWordLines( words, data.text ),
		[ data, words ]
	);

	// The cross references of a verse, added to those already open.
	const getVersesChange = ( reference ) => {
		const id = getVerseId( reference );
		return {
			opened: opened.some( ( item ) => item.id === id )
				? opened
				: [ ...opened, { id, limit: FIRST_VERSES } ],
			links: 'references',
			isAll: false,
		};
	};

	const getMessage = () => {
		if ( ! words.length ) {
			return 'Add a word above to see the verses it’s in.';
		}
		return found.verses.length ? null : 'Not in the Hebrew and Greek text';
	};
	const message = getMessage();
	const count = found.verses.length;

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
									href={ getHref(
										getVersesChange( reference )
									) }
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
		<>
			{ controls &&
				count > 0 &&
				createPortal(
					<span className={ styles.count }>
						{ count.toLocaleString( 'en' ) }{ ' ' }
						{ count === 1 ? 'verse' : 'verses' }
					</span>,
					controls
				) }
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
						dictionary={ data.dictionary }
						getColor={ getColor }
						isCircle={ isCircle }
						active={ active }
						setActive={ setActive }
						onChoose={ ( reference ) =>
							go( getVersesChange( reference ) )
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
		</>
	);
}

WordMap.propTypes = {
	// { text, dictionary }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it. Only the words are
	// shown.
	opened: PropTypes.array.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	isCircle: PropTypes.bool.isRequired,
	// Where in the header to put the count.
	controls: PropTypes.object,
	// The address of the page with some of it changed.
	getHref: PropTypes.func.isRequired,
	// Goes to the page with some of it changed.
	go: PropTypes.func.isRequired,
	// For the click on a link to another address of the page.
	onGo: PropTypes.func.isRequired,
};
