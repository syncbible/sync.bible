// External
import PropTypes from 'prop-types';

// Internal
import { getReferenceFromString } from '../lib/reference.js';
import { getPassageAddress, getVerseName } from '../map/lib/cross-reference-map.js';
import { getWordColor } from '../map/lib/word-map.js';
import Choices from './choices.jsx';
import { getLinksOf, getNews } from './lib/explore.js';
import {
	getEnglishParts,
	getHebrewOrGreekParts,
	getSharedWording,
} from './lib/verse-text.js';
import styles from './styles.module.scss';
import VerseText from './verse-text.jsx';

const getName = ( id ) => getVerseName( getReferenceFromString( id ) );

/** The shown verse, the verses its words lead to, and what it's linked to. */
export default function VersePanel( {
	data,
	map,
	links,
	followed,
	added,
	onFollow,
	onAdd,
	onShow,
	onRemove,
} ) {
	const { active, verses } = map;
	const linked = getLinksOf( links, active );
	const news =
		added?.id === active ? getNews( links, active, added.from ) : null;
	const original = getHebrewOrGreekParts( data, active );
	const isHebrew = original.some( ( { text } ) =>
		/\p{Script=Hebrew}/u.test( text )
	);
	const text = {
		isMarked: data.words.canFollow,
		selected: followed,
		onSelect: ( strongs ) =>
			onFollow( strongs === followed ? null : strongs ),
	};

	return (
		<>
			<section className={ styles.verse }>
				<header>
					<h2>{ getName( active ) }</h2>
					<a
						href={ getPassageAddress(
							getReferenceFromString( active ),
							[ 'KJV' ]
						) }
					>
						Read
					</a>
					<button
						type="button"
						className={ styles.quiet }
						onClick={ onRemove }
					>
						Remove
					</button>
				</header>
				<p>
					<VerseText
						parts={ getEnglishParts( data, active ) }
						{ ...text }
					/>
				</p>
				<p
					className={ styles.original }
					lang={ isHebrew ? 'he' : 'el' }
					dir={ isHebrew ? 'rtl' : undefined }
				>
					<VerseText parts={ original } { ...text } />
				</p>
			</section>

			{ followed && (
				<Choices
					key={ `${ active }-${ followed }` }
					data={ data }
					strongs={ followed }
					from={ active }
					verses={ verses }
					onChoose={ onAdd }
					onClose={ () => onFollow( null ) }
				/>
			) }

			{ ! followed && (
				<>
					<p className={ styles.note }>
						{ data.words.wordsAt.has( active )
							? 'Tap an underlined word to see where else it’s used.'
							: 'None of this verse’s words lead anywhere. Try another verse.' }
					</p>
					<div role="status">
						{ news?.loop > 0 && (
							<p className={ styles.news }>
								You’ve closed a loop of { news.loop } verses.
							</p>
						) }
						{ news?.others.length > 0 && (
							<p className={ styles.news }>
								It’s also linked to{ ' ' }
								{ news.others
									.map( ( { id } ) => getName( id ) )
									.join( ', ' ) }
								.
							</p>
						) }
					</div>
				</>
			) }

			{ ! followed && linked.length > 0 && (
				<section className={ styles.links }>
					<h3>Linked on your map</h3>
					<ul>
						{ linked.map( ( { id, words } ) => (
							<li key={ id }>
								<button
									type="button"
									className={ styles.choice }
									onClick={ () => onShow( id ) }
								>
									<b>{ getName( id ) }</b>
									<span className={ styles.shared }>
										{ words.map( ( strongs ) => (
											<span
												key={ strongs }
												className={ styles.word }
												style={ {
													'--word':
														getWordColor( strongs ),
												} }
											>
												{ getSharedWording(
													data,
													active,
													id,
													strongs
												) }{ ' ' }
												<bdi>
													{
														data.dictionary[
															strongs
														]?.lemma
													}
												</bdi>
											</span>
										) ) }
									</span>
								</button>
							</li>
						) ) }
					</ul>
				</section>
			) }
		</>
	);
}

VersePanel.propTypes = {
	data: PropTypes.object.isRequired,
	// { verses, active }, with a verse shown.
	map: PropTypes.object.isRequired,
	// From getLinks.
	links: PropTypes.array.isRequired,
	// The word whose verses are shown.
	followed: PropTypes.string,
	// { id, from } for the verse that was just added.
	added: PropTypes.object,
	onFollow: PropTypes.func.isRequired,
	onAdd: PropTypes.func.isRequired,
	onShow: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};
