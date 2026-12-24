// External
import PropTypes from 'prop-types';
import { useState } from 'react';

// Internal
import { getReferenceFromString } from '../lib/reference.js';
import { getVerseName } from '../map/lib/cross-reference-map.js';
import { findVerses } from './lib/explore.js';
import { getEnglishParts, getWording } from './lib/verse-text.js';
import styles from './styles.module.scss';
import VerseText from './verse-text.jsx';

// How many verses to show at first, and to add each time.
const STEP = 5;

const getCount = ( count, name ) =>
	`${ count.toLocaleString() } ${ name }${ count === 1 ? '' : 's' }`;

/** The verses a word leads to, to add to the map. */
export default function Choices( {
	data,
	strongs,
	from,
	verses,
	onChoose,
	onClose,
} ) {
	const [ limit, setLimit ] = useState( STEP );
	const found = findVerses( data.words, strongs, from );
	const { lemma, translit, xlit } = data.dictionary[ strongs ] || {};
	const name = from
		? getWording( data, from, strongs )
		: data.usualEnglish[ strongs ] || strongs;

	return (
		<section className={ styles.choices } aria-label="Verses to add">
			<header>
				<h3>
					{ name } <bdi>{ lemma }</bdi>{ ' ' }
					<i>{ translit || xlit }</i>
				</h3>
				<button
					type="button"
					className={ styles.quiet }
					onClick={ onClose }
				>
					Close
				</button>
			</header>
			<p className={ styles.note } role="status">
				{ found.length > 0
					? `In ${ getCount( found.length, from ? 'other verse' : 'verse' ) }. Pick one to add it to your map.`
					: 'This word is too common to follow, or is only used once.' }
			</p>
			<ul>
				{ found.slice( 0, limit ).map( ( { id, words } ) => (
					<li key={ id }>
						<button
							type="button"
							className={ styles.choice }
							onClick={ () => onChoose( id ) }
						>
							<span className={ styles.choiceTitle }>
								<b>
									{ getVerseName( getReferenceFromString( id ) ) }
								</b>
								{ from && (
									<small>
										{ getCount( words.length, 'word' ) } in
										common
									</small>
								) }
								{ verses.includes( id ) && (
									<small>On your map</small>
								) }
							</span>
							<span>
								<VerseText
									parts={ getEnglishParts( data, id ) }
									isMarked={ ( word ) =>
										words.includes( word )
									}
								/>
							</span>
						</button>
					</li>
				) ) }
			</ul>
			{ found.length > limit && (
				<button
					type="button"
					className={ styles.button }
					onClick={ () => setLimit( limit + STEP ) }
				>
					Show more
				</button>
			) }
		</section>
	);
}

Choices.propTypes = {
	// { text, kjv, dictionary, usualEnglish, words }.
	data: PropTypes.object.isRequired,
	strongs: PropTypes.string.isRequired,
	// The verse the word is followed from, if any.
	from: PropTypes.string,
	// The verses on the map.
	verses: PropTypes.array.isRequired,
	onChoose: PropTypes.func.isRequired,
	onClose: PropTypes.func.isRequired,
};
