// External
import PropTypes from 'prop-types';
import tinycolor from 'tinycolor2';

// Internal
import RemoveSvg from '../components/svg/remove';
import { getName, wordColor } from './node-looks.js';
import styles from './styles.module.scss';

// An open word or verse, in the header.
export default function Pill( { node, onShow, onRemove } ) {
	const { type, label, strongs } = node;
	const colour = type === 'word' ? wordColor( strongs ) : null;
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
			<button type="button" onClick={ onShow }>
				{ getName( node ) }
			</button>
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
	onShow: PropTypes.func.isRequired,
	onRemove: PropTypes.func.isRequired,
};
