// External
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import { getBall } from './lib/balls.js';
import styles from './styles.module.scss';

/** Words as coloured balls. They're buttons if there's something to do with them. */
export default function Balls( { words, shared, selected, getName, onSelect } ) {
	return (
		<span className={ styles.balls }>
			{ words.map( ( strongs ) => {
				const { outer, inner } = getBall( strongs );
				const ball = {
					className: classnames(
						styles.ball,
						shared && ! shared.includes( strongs ) && styles.faint,
						strongs === selected && styles.selectedBall
					),
					style: { '--outer': outer, '--inner': inner },
				};
				return onSelect ? (
					<button
						key={ strongs }
						type="button"
						aria-label={ getName( strongs ) }
						aria-pressed={ strongs === selected }
						onClick={ () => onSelect( strongs ) }
						{ ...ball }
					/>
				) : (
					<span key={ strongs } { ...ball } />
				);
			} ) }
		</span>
	);
}

Balls.propTypes = {
	// Strong's numbers.
	words: PropTypes.array.isRequired,
	// Those to show clearly, if not all of them.
	shared: PropTypes.array,
	selected: PropTypes.string,
	// What a word is called, for screen readers. Needed with onSelect.
	getName: PropTypes.func,
	// Called with a word's Strong's number.
	onSelect: PropTypes.func,
};
