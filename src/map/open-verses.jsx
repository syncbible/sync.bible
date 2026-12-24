// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import tinycolor from 'tinycolor2';

// Internal
import { FIRST_VERSES } from '../lib/map-address.js';
import { getReferenceText } from '../lib/reference.js';
import { getVerseId } from '../lib/verse-map.js';
import { getOriginalParts, getTranslationParts } from '../lib/verse-parts.js';
import { isStrongs } from '../lib/word.js';
import styles from './styles.module.scss';

/**
 * The open verses, as they're written: the Greek or Hebrew, then the KJV.
 * Clicking a word adds it to the map, or takes it off if it's on it.
 */
export default function OpenVerses( {
	data,
	opened,
	references,
	getColor,
	activeWord,
	setActive,
	getHref,
	onGo,
} ) {
	const words = opened
		.map( ( { id } ) => id )
		.filter( ( id ) => isStrongs( id ) );

	const renderWord = ( { text, strongs }, isRepeat ) => {
		const isOpen = words.includes( strongs );
		const color = getColor( strongs );
		return (
			<a
				className={ classnames(
					styles.word,
					isOpen && styles.open,
					activeWord === strongs && styles.active
				) }
				style={ {
					'--word': color,
					'--on-word': tinycolor( color ).isDark() ? '#fff' : '#000',
				} }
				href={ getHref( {
					opened: isOpen
						? opened.filter( ( { id } ) => id !== strongs )
						: [ ...opened, { id: strongs, limit: FIRST_VERSES } ],
				} ) }
				title={ [
					data.dictionary[ strongs ]?.lemma,
					data.usualEnglish[ strongs ],
					strongs,
					isOpen ? '– remove from the map' : '– add to the map',
				]
					.filter( Boolean )
					.join( ' ' ) }
				// The translation has the same links as the original.
				tabIndex={ isRepeat ? -1 : undefined }
				onPointerEnter={ () => setActive( { strongs } ) }
				onPointerLeave={ () => setActive( null ) }
				onFocus={ () => setActive( { strongs } ) }
				onBlur={ () => setActive( null ) }
				onClick={ onGo }
			>
				{ text }
			</a>
		);
	};

	const renderParts = ( parts, isRepeat ) =>
		parts.map( ( part, index ) => (
			<span key={ index }>
				{ part.hasSpace && ' ' }
				{ part.strongs ? renderWord( part, isRepeat ) : part.text }
			</span>
		) );

	return references.map( ( reference ) => {
		const { book, chapter, verse } = reference;
		const getVerse = ( books ) =>
			books[ book ]?.[ chapter - 1 ]?.[ verse - 1 ];
		const original = getOriginalParts( getVerse( data.text ) );
		const translation = getTranslationParts( getVerse( data.kjv ) );
		const isHebrew = original.some( ( { text } ) =>
			/\p{Script=Hebrew}/u.test( text )
		);
		return (
			<section key={ getVerseId( reference ) } className={ styles.verse }>
				<h2>{ getReferenceText( reference ) }</h2>
				{ original.length > 0 && (
					<p
						lang={ isHebrew ? 'he' : 'el' }
						dir={ isHebrew ? 'rtl' : undefined }
					>
						{ renderParts( original, false ) }
					</p>
				) }
				{ translation.length > 0 && (
					<p>{ renderParts( translation, original.length > 0 ) }</p>
				) }
			</section>
		);
	} );
}

OpenVerses.propTypes = {
	// { text, dictionary, kjv, usualEnglish }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it.
	opened: PropTypes.array.isRequired,
	// The open verses, each { book, chapter, verse }.
	references: PropTypes.array.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	// The Strong's number of the word that's hovered or focused.
	activeWord: PropTypes.string,
	// Called with { strongs }, or null.
	setActive: PropTypes.func.isRequired,
	getHref: PropTypes.func.isRequired,
	onGo: PropTypes.func.isRequired,
};
