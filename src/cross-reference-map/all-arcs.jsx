// External
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import { addArc, addCurve, getShades } from '../lib/arc-density.js';
import { getCurve } from '../lib/circle.js';
import { VERSE_COUNT } from '../lib/cross-reference-map.js';
import { getLinkColor } from '../lib/link-color.js';
import Books from './books.jsx';
import CircleBooks from './circle-books.jsx';
import { getCircle, getScale, useSize } from './layout.js';
import styles from './styles.module.scss';

const TOP = 16;
// How long to work for at a time, so the page stays responsive.
const WORK_TIME = 12;

// Each makes a function that adds a link to a picture that has density
// points to each pixel.
const getLineAdder = ( { line, toX }, density, width, height ) => {
	const toColumn = ( position ) =>
		Math.round( toX( position + 0.5 ) * density );
	// Every arc is the same shape, and the widest reaches the top.
	const rise = ( line - TOP ) / ( toX( VERSE_COUNT - 1 ) - toX( 0 ) );
	return ( picture, { from, to } ) => {
		const start = toColumn( from );
		const end = toColumn( to );
		addArc(
			picture,
			width,
			height,
			start,
			end,
			( end - start ) * rise,
			getLinkColor( from, to )
		);
	};
};

const getCircleAdder = ( { x, y, radius }, density, width, height ) => {
	const circle = {
		x: x * density,
		y: y * density,
		radius: radius * density,
	};
	return ( picture, { from, to } ) => {
		const { start, control, end } = getCurve( circle, from, to, 0 );
		addCurve(
			picture,
			width,
			height,
			start,
			control,
			end,
			getLinkColor( from, to )
		);
	};
};

/** Every link in the Bible, across a line or circle of every verse. */
export default function AllArcs( { links, isCircle } ) {
	const ref = useRef();
	const canvasRef = useRef();
	const [ isDrawn, setIsDrawn ] = useState( false );
	const size = useSize( ref );
	const scale = useMemo(
		() => size && ! isCircle && getScale( size, TOP ),
		[ size, isCircle ]
	);
	const circle = useMemo(
		() => size && isCircle && getCircle( size ),
		[ size, isCircle ]
	);
	const canvasHeight = scale ? scale.line : size?.height;

	useEffect( () => {
		if ( ! size ) {
			return;
		}
		const canvas = canvasRef.current;
		const density = window.devicePixelRatio || 1;
		const width = Math.round( size.width * density );
		const height = Math.round( canvasHeight * density );
		if ( ! width || ! height ) {
			return;
		}
		const addLink = circle
			? getCircleAdder( circle, density, width, height )
			: getLineAdder( scale, density, width, height );
		const picture = new Float32Array( width * height * 4 );
		let next = 0;
		let frame;
		const addSome = () => {
			const stop = window.performance.now() + WORK_TIME;
			do {
				links
					.slice( next, next + 100 )
					.forEach( ( link ) => addLink( picture, link ) );
				next += 100;
			} while ( next < links.length && window.performance.now() < stop );
			if ( next < links.length ) {
				frame = window.requestAnimationFrame( addSome );
				return;
			}
			canvas.width = width;
			canvas.height = height;
			canvas
				.getContext( '2d' )
				.putImageData(
					new window.ImageData( getShades( picture ), width ),
					0,
					0
				);
			setIsDrawn( true );
		};
		addSome();
		return () => window.cancelAnimationFrame( frame );
	}, [ links, scale, circle, size, canvasHeight ] );

	return (
		<div ref={ ref } className={ styles.all } aria-hidden="true">
			{ ! isDrawn && <p className={ styles.message }>Drawing…</p> }
			<canvas
				ref={ canvasRef }
				style={ size && { width: size.width, height: canvasHeight } }
			/>
			<svg>
				{ scale && <Books scale={ scale } width={ size.width } /> }
				{ circle && <CircleBooks circle={ circle } /> }
			</svg>
		</div>
	);
}

AllArcs.propTypes = {
	// Each { from, to }, the positions of two verses.
	links: PropTypes.arrayOf( PropTypes.object ).isRequired,
	isCircle: PropTypes.bool.isRequired,
};
