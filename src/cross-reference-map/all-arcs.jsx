// External
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import { addArc, getShades } from '../lib/arc-density.js';
import { VERSE_COUNT } from '../lib/cross-reference-map.js';
import Books from './books.jsx';
import { getScale, useSize } from './layout.js';
import styles from './styles.module.scss';

const TOP = 16;
// How long to work for at a time, so the page stays responsive.
const WORK_TIME = 12;

// As [ red, green, blue ], from #rrggbb.
const parseColor = ( color ) =>
	color
		.trim()
		.match( /[0-9a-f]{2}/gi )
		.map( ( part ) => parseInt( part, 16 ) );

/** Every link in the Bible, as arcs over a line of every verse. */
export default function AllArcs( { groups } ) {
	const ref = useRef();
	const canvasRef = useRef();
	const [ isDrawn, setIsDrawn ] = useState( false );
	const size = useSize( ref );
	const scale = useMemo( () => size && getScale( size, TOP ), [ size ] );

	useEffect( () => {
		if ( ! scale ) {
			return;
		}
		const canvas = canvasRef.current;
		const density = window.devicePixelRatio || 1;
		const width = Math.round( size.width * density );
		const height = Math.round( scale.line * density );
		if ( ! width || ! height ) {
			return;
		}
		const toColumn = ( position ) =>
			Math.round( scale.toX( position + 0.5 ) * density );
		// Every arc is the same shape, and the widest reaches the top.
		const rise =
			( height - TOP * density ) /
			( toColumn( VERSE_COUNT - 1 ) - toColumn( 0 ) );
		const counts = groups.map( () => new Float32Array( width * height ) );
		const darkMode = window.matchMedia( '(prefers-color-scheme: dark)' );
		let frame;

		const draw = () => {
			const computed = window.getComputedStyle( canvas );
			const colors = groups.map( ( { color } ) =>
				parseColor( computed.getPropertyValue( color ) )
			);
			canvas.width = width;
			canvas.height = height;
			canvas
				.getContext( '2d' )
				.putImageData(
					new window.ImageData( getShades( counts, colors ), width ),
					0,
					0
				);
		};

		let group = 0;
		let next = 0;
		const count = () => {
			const stop = window.performance.now() + WORK_TIME;
			while ( group < groups.length ) {
				const { links } = groups[ group ];
				for ( ; next < links.length; next++ ) {
					if ( next % 100 === 0 && window.performance.now() > stop ) {
						frame = window.requestAnimationFrame( count );
						return;
					}
					const start = toColumn( links[ next ].from );
					const end = toColumn( links[ next ].to );
					addArc(
						counts[ group ],
						width,
						height,
						start,
						end,
						( end - start ) * rise
					);
				}
				group++;
				next = 0;
			}
			draw();
			setIsDrawn( true );
			darkMode.addEventListener( 'change', draw );
		};
		count();

		return () => {
			window.cancelAnimationFrame( frame );
			darkMode.removeEventListener( 'change', draw );
		};
	}, [ groups, scale, size ] );

	return (
		<div ref={ ref } className={ styles.all } aria-hidden="true">
			{ ! isDrawn && <p className={ styles.message }>Drawing…</p> }
			<canvas
				ref={ canvasRef }
				style={ scale && { width: size.width, height: scale.line } }
			/>
			<svg>
				{ scale && <Books scale={ scale } width={ size.width } /> }
			</svg>
		</div>
	);
}

AllArcs.propTypes = {
	// { color, links }, where color is the name of a CSS variable.
	groups: PropTypes.arrayOf( PropTypes.object ).isRequired,
};
