// External
import PropTypes from 'prop-types';
import { useState } from 'react';

// Internal
import AddSvg from '../components/svg/add';
import RemoveSvg from '../components/svg/remove';
import { getReferenceFromString } from '../lib/reference.js';
import { getVerseName } from '../map/lib/cross-reference-map.js';
import Balls from './balls.jsx';
import { sortShared } from './lib/balls.js';
import { findVerses } from './lib/explore.js';
import styles from './styles.module.scss';

// How many verses to show at first, and to add each time.
const STEP = 8;

const getName = ( id ) => getVerseName( getReferenceFromString( id ) );

// The verses a ball leads to, each as its own balls.
function BallChoices( { data, strongs, from, verses, onChoose } ) {
	const [ limit, setLimit ] = useState( STEP );
	const found = findVerses( data.words, strongs, from );
	return (
		<ul className={ styles.clusters }>
			{ found.slice( 0, limit ).map( ( { id, words } ) => (
				<li key={ id }>
					<button
						type="button"
						className={ styles.cluster }
						aria-label={ getName( id ) }
						// Whether it's on the map.
						aria-pressed={ verses.includes( id ) }
						onClick={ () => onChoose( id ) }
					>
						<Balls
							words={ sortShared(
								data.words.wordsAt.get( id ),
								words
							) }
							shared={ words }
						/>
					</button>
				</li>
			) ) }
			{ found.length > limit && (
				<li>
					<button
						type="button"
						className={ styles.cluster }
						aria-label="Show more"
						onClick={ () => setLimit( limit + STEP ) }
					>
						<AddSvg />
					</button>
				</li>
			) }
		</ul>
	);
}

BallChoices.propTypes = {
	data: PropTypes.object.isRequired,
	strongs: PropTypes.string.isRequired,
	from: PropTypes.string.isRequired,
	verses: PropTypes.array.isRequired,
	onChoose: PropTypes.func.isRequired,
};

/** The shown verse as balls, and the verses that share the one that's tapped. */
export default function BallPanel( {
	data,
	map,
	followed,
	onFollow,
	onAdd,
	onRemove,
} ) {
	const { active, verses } = map;
	return (
		<>
			<section className={ styles.bigBalls } aria-label={ getName( active ) }>
				<Balls
					words={ data.words.wordsAt.get( active ) || [] }
					selected={ followed }
					getName={ ( strongs ) =>
						data.usualEnglish[ strongs ] || strongs
					}
					onSelect={ ( strongs ) =>
						onFollow( strongs === followed ? null : strongs )
					}
				/>
				<button
					type="button"
					className={ styles.icon }
					aria-label="Remove this verse"
					onClick={ onRemove }
				>
					<RemoveSvg />
				</button>
			</section>
			{ followed && (
				<BallChoices
					key={ `${ active }-${ followed }` }
					data={ data }
					strongs={ followed }
					from={ active }
					verses={ verses }
					onChoose={ onAdd }
				/>
			) }
		</>
	);
}

BallPanel.propTypes = {
	// { words, usualEnglish }, among others.
	data: PropTypes.object.isRequired,
	// { verses, active }, with a verse shown.
	map: PropTypes.object.isRequired,
	// The word whose verses are shown.
	followed: PropTypes.string,
	onFollow: PropTypes.func.isRequired,
	onAdd: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};
