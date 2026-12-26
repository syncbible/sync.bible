// External
import PropTypes from 'prop-types';
import { useState } from 'react';

// Internal
import { getReferenceFromString } from '../lib/reference.js';
import {
	getPassageAddress,
	getVerseName,
} from '../map/lib/cross-reference-map.js';
import { getVersesTogether } from './lib/company.js';
import { getEnglishParts } from './lib/verse-text.js';
import styles from './styles.module.scss';
import VerseText from './verse-text.jsx';

// How many verses to show at first, and to add each time.
const STEP = 5;

/** A word that the chosen one keeps company with, and the verses they share. */
export default function Companion( {
	data,
	word,
	strongs,
	together,
	onChoose,
} ) {
	const [ limit, setLimit ] = useState( 0 );
	const verses = limit ? getVersesTogether( data.words, word, strongs ) : [];
	return (
		<li>
			<div className={ styles.companion }>
				<button
					type="button"
					className={ styles.name }
					onClick={ () => onChoose( strongs ) }
				>
					{ data.usualEnglish[ strongs ] }{ ' ' }
					<bdi>{ data.dictionary[ strongs ]?.lemma }</bdi>
				</button>
				<button
					type="button"
					className={ styles.quiet }
					aria-expanded={ limit > 0 }
					onClick={ () => setLimit( limit ? 0 : STEP ) }
				>
					{ together } verses
				</button>
			</div>
			{ limit > 0 && (
				<ul className={ styles.verses }>
					{ verses.slice( 0, limit ).map( ( id ) => (
						<li key={ id }>
							<a
								href={ getPassageAddress(
									getReferenceFromString( id ),
									[ 'KJV' ]
								) }
							>
								{ getVerseName( getReferenceFromString( id ) ) }
							</a>{ ' ' }
							<VerseText
								parts={ getEnglishParts( data, id ) }
								isMarked={ ( other ) =>
									other === word || other === strongs
								}
							/>
						</li>
					) ) }
				</ul>
			) }
			{ limit > 0 && verses.length > limit && (
				<button
					type="button"
					className={ styles.quiet }
					onClick={ () => setLimit( limit + STEP ) }
				>
					Show more
				</button>
			) }
		</li>
	);
}

Companion.propTypes = {
	// { words, kjv, dictionary, usualEnglish }.
	data: PropTypes.object.isRequired,
	// The chosen word.
	word: PropTypes.string.isRequired,
	// This one.
	strongs: PropTypes.string.isRequired,
	// How many verses they share.
	together: PropTypes.number.isRequired,
	onChoose: PropTypes.func.isRequired,
};
