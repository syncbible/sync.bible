// External
import classnames from 'classnames';
import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

// Internal
import { getReferenceFromString } from '../lib/reference.js';
import { getVerseName } from '../map/lib/cross-reference-map.js';
import { getWordColor } from '../map/lib/word-map.js';
import Balls from './balls.jsx';
import { getBall } from './lib/balls.js';
import { HEIGHT, WIDTH } from './lib/layout.js';
import styles from './styles.module.scss';

const isStill = () =>
	window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

/** The verses, with a line between each two that share a word. */
export default function MapView( {
	places,
	links,
	active,
	data,
	showsWords,
	onShow,
} ) {
	const scrollRef = useRef( null );
	const all = [ ...places.values() ];
	const left = Math.min( ...all.map( ( { x } ) => x ) ) - WIDTH / 2;
	const top = Math.min( ...all.map( ( { y } ) => y ) ) - HEIGHT / 2;
	const width = Math.max( ...all.map( ( { x } ) => x ) ) + WIDTH / 2 - left;
	const height = Math.max( ...all.map( ( { y } ) => y ) ) + HEIGHT / 2 - top;
	const getPlace = ( id ) => {
		const { x, y } = places.get( id );
		return { x: x - left, y: y - top };
	};

	// Keep the shown verse in the middle.
	const { x, y } = getPlace( active );
	useEffect( () => {
		const element = scrollRef.current;
		element.scrollTo( {
			left: x - element.clientWidth / 2,
			top: y - element.clientHeight / 2,
			behavior: isStill() ? 'auto' : 'smooth',
		} );
	}, [ active, x, y ] );

	const lines = links.map( ( { from, to, words } ) => ( {
		key: `${ from }-${ to }`,
		start: getPlace( from ),
		end: getPlace( to ),
		words,
		isActive: from === active || to === active,
	} ) );

	return (
		// Focusable, to scroll it with the keyboard.
		<div
			ref={ scrollRef }
			className={ styles.map }
			role="group"
			aria-label="Your map"
			tabIndex={ 0 }
		>
			<div className={ styles.canvas } style={ { width, height } }>
				<svg width={ width } height={ height } aria-hidden="true">
					{ lines.map( ( { key, start, end, words, isActive } ) => (
						<line
							key={ key }
							x1={ start.x }
							y1={ start.y }
							x2={ end.x }
							y2={ end.y }
							style={ { '--word': showsWords
	? getWordColor( words[ 0 ] )
	: getBall( words[ 0 ] ).outer } }
							strokeWidth={ Math.min( words.length, 5 ) * 3 - 1 }
							opacity={ isActive ? 1 : 0.35 }
						/>
					) ) }
				</svg>
				{ lines
					.filter( ( { isActive } ) => isActive )
					.map( ( { key, start, end, words } ) => (
						<span
							key={ key }
							className={ styles.lineLabel }
							style={ {
								left: ( start.x + end.x ) / 2,
								top: ( start.y + end.y ) / 2,
							} }
							aria-hidden="true"
						>
							{ showsWords ? (
								<>
									{ data.usualEnglish[ words[ 0 ] ] ||
										words[ 0 ] }
									{ words.length > 1 &&
										` +${ words.length - 1 }` }
								</>
							) : (
								<Balls words={ words } />
							) }
						</span>
					) ) }
				{ [ ...places.keys() ].map( ( id ) => (
					<button
						key={ id }
						type="button"
						className={ classnames(
							styles.node,
							id === active && styles.activeNode,
							! showsWords && styles.ballNode
						) }
						style={ {
							left: getPlace( id ).x,
							top: getPlace( id ).y,
						} }
						aria-label={ getVerseName( getReferenceFromString( id ) ) }
						aria-current={ id === active ? 'true' : undefined }
						onClick={ () => onShow( id ) }
					>
						{ showsWords ? (
							getVerseName( getReferenceFromString( id ) )
						) : (
							<Balls words={ data.words.wordsAt.get( id ) || [] } />
						) }
					</button>
				) ) }
			</div>
		</div>
	);
}

MapView.propTypes = {
	// A Map of each verse's id to { x, y }.
	places: PropTypes.instanceOf( Map ).isRequired,
	// From getLinks.
	links: PropTypes.array.isRequired,
	active: PropTypes.string.isRequired,
	// { words, usualEnglish }, among others.
	data: PropTypes.object.isRequired,
	// Whether to name the verses and words, rather than show balls.
	showsWords: PropTypes.bool.isRequired,
	onShow: PropTypes.func.isRequired,
};
