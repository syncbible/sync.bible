// External
import PropTypes from 'prop-types';
import tinycolor from 'tinycolor2';

// Internal
import RemoveSvg from '../../components/svg/remove';
import { getName, wordColor } from './node-looks.js';
import styles from './styles.module.scss';

// An open word or verse, in the header.
export default function Pill( { node, color, onShow, href, onRemove } ) {
	const { type, label, strongs } = node;
	const colour = type === 'word' ? color || wordColor( strongs ) : null;
	const name = getName( node );
	return (
		<li
			className={ styles.pill }
			style={
				colour
					? {
							background: colour,
							color: tinycolor( colour ).isDark()
								? '#fff'
								: '#000',
					  }
					: undefined
			}
		>
			{ onShow && (
				<button type="button" onClick={ onShow }>
					{ name }
				</button>
			) }
			{ ! onShow && href && (
				<a href={ href } title="Open in sync.bible">
					{ name }
				</a>
			) }
			{ ! onShow && ! href && <span>{ name }</span> }
			<button
				type="button"
				className={ styles.removePill }
				title={ `Remove ${ strongs || label }` }
				aria-label={ `Remove ${ strongs || label }` }
				onClick={ ( event ) => {
					// Keep the focus in the list, to remove several in a row.
					const pill = event.currentTarget.closest( 'li' );
					const next =
						pill.nextElementSibling || pill.previousElementSibling;
					next?.querySelector( 'button:last-child' ).focus();
					onRemove();
				} }
			>
				<RemoveSvg />
			</button>
		</li>
	);
}

Pill.propTypes = {
	node: PropTypes.shape( {
		type: PropTypes.oneOf( [ 'word', 'verse' ] ).isRequired,
		label: PropTypes.string,
		strongs: PropTypes.string,
		forms: PropTypes.arrayOf( PropTypes.string ),
		english: PropTypes.string,
	} ).isRequired,
	// The word's colour, if not the map's.
	color: PropTypes.string,
	// Scrolls to it, if it's somewhere to scroll to.
	onShow: PropTypes.func,
	// Where else it goes.
	href: PropTypes.string,
	onRemove: PropTypes.func.isRequired,
};
