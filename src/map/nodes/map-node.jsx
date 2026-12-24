// External
import PropTypes from 'prop-types';

// Internal
import activateOnKey from '../../lib/activate-on-key.js';
import stripPointing from '../../lib/strip-pointing.js';
import { MOST_ADDED } from '../lib/verse-map.js';
import {
	ENGLISH_HEIGHT,
	MORE_HEIGHT,
	MORE_ROOM,
	MORE_WIDTH,
	NODE_RADIUS,
	VERSE_RADIUS,
	wordColor,
} from './node-looks.js';
import styles from './styles.module.scss';

const WordDrawing = ( { node, entry, getColor } ) => {
	const { strongs, forms, english, wordings, isUsual, left, isAbove } = node;
	const above =
		NODE_RADIUS +
		24 +
		( english ? ENGLISH_HEIGHT : 0 ) +
		( left ? MORE_ROOM : 0 );
	return (
		<>
			<title>
				{ [
					forms.join( ', ' ),
					wordings?.join( ', ' ),
					entry?.lemma,
					entry?.translit || entry?.xlit,
					entry?.kjv_def,
				]
					.filter( Boolean )
					.join( ' | ' ) }
			</title>
			<circle
				r={ NODE_RADIUS }
				fill={ strongs ? getColor( strongs ) : wordColor() }
			/>
			<text
				className={ styles.label }
				y={ isAbove ? -above : NODE_RADIUS + 20 }
				textAnchor="middle"
			>
				<tspan className={ styles.form } x={ 0 }>
					{ stripPointing( forms[ 0 ] ) }
				</tspan>
				{ english && (
					<tspan
						className={
							isUsual ? styles.usualEnglish : styles.english
						}
						x={ 0 }
						dy={ ENGLISH_HEIGHT }
					>
						{ english }
					</tspan>
				) }
				<tspan className={ styles.number } x={ 0 } dy="1.4em">
					{ strongs }
				</tspan>
			</text>
		</>
	);
};

WordDrawing.propTypes = {
	node: PropTypes.shape( {
		strongs: PropTypes.string,
		forms: PropTypes.arrayOf( PropTypes.string ).isRequired,
		english: PropTypes.string,
		// Everything it's translated as in the open verses.
		wordings: PropTypes.arrayOf( PropTypes.string ),
		// Whether the English is what it usually is, not from a verse.
		isUsual: PropTypes.bool,
		left: PropTypes.number,
		isAbove: PropTypes.bool.isRequired,
	} ).isRequired,
	// The word in Strong's dictionary.
	entry: PropTypes.shape( {
		lemma: PropTypes.string,
		translit: PropTypes.string,
		xlit: PropTypes.string,
		kjv_def: PropTypes.string,
	} ),
	getColor: PropTypes.func.isRequired,
};

// The button for more of a word's verses, under its label.
const MoreButton = ( { node, onClick } ) => {
	const { forms, english, left, isAbove } = node;
	const top = isAbove
		? -NODE_RADIUS - MORE_HEIGHT - 4
		: NODE_RADIUS + 44 + ( english ? ENGLISH_HEIGHT : 0 );
	const text =
		left > MOST_ADDED
			? `Show ${ MOST_ADDED } of ${ left.toLocaleString() }`
			: `Show all (${ left } left)`;
	return (
		<g
			className={ styles.more }
			role="button"
			tabIndex={ 0 }
			aria-label={ `${ stripPointing( forms[ 0 ] ) }: ${ text }` }
			transform={ `translate(0,${ top })` }
			onClick={ onClick }
			onKeyDown={ activateOnKey( onClick ) }
		>
			<rect
				x={ -MORE_WIDTH / 2 }
				width={ MORE_WIDTH }
				height={ MORE_HEIGHT }
				rx={ MORE_HEIGHT / 2 }
			/>
			<text
				y={ MORE_HEIGHT / 2 }
				textAnchor="middle"
				dominantBaseline="central"
			>
				{ text }
			</text>
		</g>
	);
};

MoreButton.propTypes = {
	node: PropTypes.shape( {
		forms: PropTypes.arrayOf( PropTypes.string ).isRequired,
		english: PropTypes.string,
		// How many of its verses aren't shown.
		left: PropTypes.number.isRequired,
		isAbove: PropTypes.bool.isRequired,
	} ).isRequired,
	onClick: PropTypes.func.isRequired,
};

// A word, a verse, or a note that there's nothing more to show.
export default function MapNode( { node, entry, getColor, onClick, onMore } ) {
	const { type, label, strongs, isOpen, left, isAbove, x, y } = node;
	const transform = `translate(${ x },${ y })`;
	const drawing =
		type === 'word' ? (
			<WordDrawing node={ node } entry={ entry } getColor={ getColor } />
		) : (
			<>
				<circle className={ styles.verseNode } r={ VERSE_RADIUS } />
				<text
					className={ styles.verseLabel }
					y={ isAbove ? -VERSE_RADIUS - 6 : VERSE_RADIUS + 15 }
					textAnchor="middle"
				>
					{ label }
				</text>
			</>
		);
	// There's no number to look up the verses of some words by.
	if ( type === 'note' || ( type === 'word' && ! strongs ) ) {
		return (
			<g data-node={ node.id } transform={ transform }>
				{ drawing }
			</g>
		);
	}
	return (
		<g data-node={ node.id } transform={ transform }>
			<g
				className={ styles.node }
				role="button"
				tabIndex={ 0 }
				aria-expanded={ isOpen }
				onClick={ onClick }
				onKeyDown={ activateOnKey( onClick ) }
			>
				{ drawing }
			</g>
			{ left > 0 && <MoreButton node={ node } onClick={ onMore } /> }
		</g>
	);
}

MapNode.propTypes = {
	node: PropTypes.shape( {
		id: PropTypes.string.isRequired,
		type: PropTypes.oneOf( [ 'word', 'verse', 'note' ] ).isRequired,
		label: PropTypes.string,
		strongs: PropTypes.string,
		isOpen: PropTypes.bool,
		left: PropTypes.number,
		isAbove: PropTypes.bool.isRequired,
		x: PropTypes.number.isRequired,
		y: PropTypes.number.isRequired,
	} ).isRequired,
	entry: PropTypes.object,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	onClick: PropTypes.func.isRequired,
	onMore: PropTypes.func.isRequired,
};
