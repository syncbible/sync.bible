// External
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import { getVerseName } from '../lib/cross-reference-map.js';
import { getLinkName } from '../lib/word-map.js';
import { getBlockVerse, getWordGrid } from '../lib/word-grid.js';
import styles from './styles.module.scss';

// A block is 4 × 4 of the screen's own pixels.
const CELL = 4;

/**
 * Every word of the Bible as a block, with the open words' in their colours.
 * Clicking a block adds its word. The blocks are drawn on a canvas, because
 * there are far too many to each be an element, and only the ones that change
 * are drawn again.
 */
export default function WordGrid( {
	data,
	words,
	getColor,
	activeWord,
	setActive,
	onAdd,
} ) {
	const scrollRef = useRef( null );
	const canvasRef = useRef( null );
	const unlitRef = useRef( null );
	// The colour of each number that's drawn in one, and how many blocks wide
	// the canvas is.
	const drawn = useRef( { colors: new Map(), columns: 1 } );
	// The block that's hovered: { index, x, y }.
	const [ hovered, setHovered ] = useState( null );
	const { numbers, blocks, verses } = useMemo(
		() => getWordGrid( data.text ),
		[ data ]
	);

	// A word that's hovered, here or in the sidebar, is lit too.
	const colors = useMemo(
		() =>
			new Map(
				[ ...words, activeWord ]
					.filter( Boolean )
					.map( ( strongs ) => [ strongs, getColor( strongs ) ] )
			),
		[ words, activeWord, getColor ]
	);

	const paint = ( strongs, color ) => {
		const context = canvasRef.current.getContext( '2d' );
		const { columns } = drawn.current;
		context.fillStyle = color;
		( blocks.get( strongs ) || [] ).forEach( ( index ) =>
			context.fillRect(
				( index % columns ) * CELL,
				Math.floor( index / columns ) * CELL,
				CELL,
				CELL
			)
		);
	};
	// From the page's theme.
	const getUnlit = () => getComputedStyle( unlitRef.current ).backgroundColor;

	const drawAll = () => {
		const canvas = canvasRef.current;
		const ratio = window.devicePixelRatio || 1;
		const columns = Math.max(
			1,
			Math.floor( ( scrollRef.current.clientWidth * ratio ) / CELL )
		);
		drawn.current = { colors, columns };
		canvas.width = columns * CELL;
		canvas.height = Math.ceil( numbers.length / columns ) * CELL;
		canvas.style.width = `${ canvas.width / ratio }px`;
		canvas.style.height = `${ canvas.height / ratio }px`;

		// The last row is only part of the way across.
		const context = canvas.getContext( '2d' );
		const fullRows = Math.floor( numbers.length / columns );
		context.fillStyle = getUnlit();
		context.fillRect( 0, 0, canvas.width, fullRows * CELL );
		context.fillRect(
			0,
			fullRows * CELL,
			( numbers.length % columns ) * CELL,
			CELL
		);
		colors.forEach( ( color, strongs ) => paint( strongs, color ) );
	};

	// Only what's different from what's drawn.
	const drawChanges = () => {
		const { colors: before } = drawn.current;
		before.forEach( ( color, strongs ) => {
			if ( ! colors.has( strongs ) ) {
				paint( strongs, getUnlit() );
			}
		} );
		colors.forEach( ( color, strongs ) => {
			if ( before.get( strongs ) !== color ) {
				paint( strongs, color );
			}
		} );
		drawn.current.colors = colors;
	};

	// The latest, for when the space or theme changes.
	const latestDrawAll = useRef( drawAll );
	useEffect( () => {
		latestDrawAll.current = drawAll;
	} );
	useEffect( () => {
		const draw = () => latestDrawAll.current();
		draw();
		const observer = new ResizeObserver( draw );
		observer.observe( scrollRef.current );
		const theme = window.matchMedia( '(prefers-color-scheme: dark)' );
		theme.addEventListener( 'change', draw );
		return () => {
			observer.disconnect();
			theme.removeEventListener( 'change', draw );
		};
	}, [ numbers ] );
	// eslint-disable-next-line react-hooks/exhaustive-deps
	useEffect( drawChanges, [ colors ] );

	// The block under the pointer, or -1 past the last word.
	const getIndex = ( { nativeEvent } ) => {
		const ratio = window.devicePixelRatio || 1;
		const { columns } = drawn.current;
		const column = Math.floor( ( nativeEvent.offsetX * ratio ) / CELL );
		const row = Math.floor( ( nativeEvent.offsetY * ratio ) / CELL );
		const index = row * columns + column;
		return column >= 0 && column < columns && row >= 0 && index in numbers
			? index
			: -1;
	};

	const setWord = ( strongs ) => {
		if ( strongs !== ( activeWord || null ) ) {
			setActive( strongs && { strongs } );
		}
	};
	const onLeave = () => {
		setHovered( null );
		setWord( null );
	};
	const onMove = ( event ) => {
		const index = getIndex( event );
		if ( index < 0 ) {
			onLeave();
			return;
		}
		setHovered( { index, x: event.clientX, y: event.clientY } );
		setWord( numbers[ index ] );
	};
	const onClick = ( event ) => {
		const strongs = numbers[ getIndex( event ) ];
		if ( strongs && ! words.includes( strongs ) ) {
			onAdd( strongs );
		}
	};

	const renderTooltip = () => {
		const { index, x, y } = hovered;
		const { reference, start } = getBlockVerse( verses, index );
		const { book, chapter, verse } = reference;
		const [ text ] =
			data.text[ book ][ chapter - 1 ][ verse - 1 ][ index - start ];
		const strongs = numbers[ index ];
		const count = blocks.get( strongs )?.length;
		// On the side of the pointer with more room.
		const isLeft = x > window.innerWidth / 2;
		const isAbove = y > window.innerHeight / 2;
		return (
			<div
				className={ styles.tooltip }
				style={ {
					left: x + ( isLeft ? -12 : 12 ),
					top: y + ( isAbove ? -12 : 12 ),
					transform: `translate(${ isLeft ? '-100%' : 0 }, ${
						isAbove ? '-100%' : 0
					})`,
				} }
			>
				<div>
					<bdi>{ text.replaceAll( '/', '' ) }</bdi>
					{ ` · ${ getVerseName( reference ) }` }
				</div>
				{ strongs && (
					<div>
						{ getLinkName(
							`${ count.toLocaleString( 'en' ) } ${
								count === 1 ? 'use' : 'uses'
							}`,
							strongs,
							data.dictionary,
							data.usualEnglish
						) }
					</div>
				) }
			</div>
		);
	};

	return (
		<div ref={ scrollRef } className={ styles.grid }>
			<canvas
				ref={ canvasRef }
				role="img"
				aria-label="Every word of the Bible as a block, with the open words coloured"
				onPointerMove={ onMove }
				onPointerLeave={ onLeave }
				onClick={ onClick }
			/>
			<div ref={ unlitRef } className={ styles.unlit } hidden />
			{ ! words.length && (
				<p className={ styles.hint }>
					Each block is a word of the Bible. Click one to add it.
				</p>
			) }
			{ hovered && renderTooltip() }
		</div>
	);
}

WordGrid.propTypes = {
	// { text, dictionary, usualEnglish }.
	data: PropTypes.object.isRequired,
	// The open words' Strong's numbers.
	words: PropTypes.arrayOf( PropTypes.string ).isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	// The Strong's number of the word that's hovered or focused.
	activeWord: PropTypes.string,
	// Called with { strongs }, or null.
	setActive: PropTypes.func.isRequired,
	// Called with the Strong's number of a word to add.
	onAdd: PropTypes.func.isRequired,
};
