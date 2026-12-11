// External
import classnames from 'classnames';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	buildFamilyTree,
	getFamilyOf,
	layoutTree,
	placeOtherRoots,
} from '../lib/word-tree.js';
import { getStrongsColor } from '../components/strongs-color.js';
import stripPointing from '../lib/strip-pointing.js';
import { centreOn } from '../lib/word-tree-motion.js';
import { stem } from './stem.js';
import { useTreeMotion } from './use-tree-motion.js';
import styles from './styles.module.scss';

// Room between levels for a word's label.
const LEVEL_GAP = 150;
// Wide enough for a word's label, which sits level, centred on the word.
const SIBLING_GAP = 110;
const GAPS = { levelGap: LEVEL_GAP, siblingGap: SIBLING_GAP };
// Height of a label above or below its word.
const LABEL_SPACE = 30;
const MARGIN = 40;
// Room for the label of a word on its own.
const MIN_WIDTH = 360;

const normalise = ( value ) => {
	const match = value
		.trim()
		.toUpperCase()
		.match( /^([GH])0*(\d+)$/ );
	return match ? match[ 1 ] + match[ 2 ] : null;
};

const readUrl = () => {
	const params = new URLSearchParams( window.location.search );
	return normalise( params.get( 'strongs' ) || '' ) || 'G26';
};

const fetchJson = async ( name ) => {
	const response = await fetch( `../data/${ name }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ name }` );
	}
	return response.json();
};

const nodeRadius = ( count = 1 ) => Math.min( 3 + Math.sqrt( count ) / 3, 14 );

export default function WordTree() {
	const [ strongs, setStrongs ] = useState( readUrl );
	const [ input, setInput ] = useState( strongs );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ hovered, setHovered ] = useState( null );
	const [ viewBox, setViewBox ] = useState( null );
	const svgRef = useRef();
	const leaversRef = useRef();
	const dragRef = useRef( null );

	useEffect( () => {
		Promise.all( [
			fetchJson( 'strongsObjectWithFamilies' ),
			fetchJson( 'strongsDictionary' ),
		] )
			.then( ( [ families, dictionary ] ) =>
				setData( { families, dictionary } )
			)
			.catch( ( err ) => setError( err.message ) );
	}, [] );

	// Keep the address bar in step, so a tree can be shared or bookmarked.
	// The first visit replaces, so Back leaves the page rather than going to
	// the same tree without its query string.
	const visitedRef = useRef( false );
	useEffect( () => {
		const url = `?strongs=${ strongs }`;
		if ( window.location.search !== url ) {
			window.history[ visitedRef.current ? 'pushState' : 'replaceState' ](
				null,
				'',
				url
			);
		}
		visitedRef.current = true;
		setInput( strongs );
	}, [ strongs ] );

	useEffect( () => {
		const onPopState = () => {
			// The hovered word may not be in the new tree to be left.
			setHovered( null );
			setStrongs( readUrl() );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const family = data && getFamilyOf( strongs, data.families );

	// Only changes with the family, so that its tree stays put.
	const layout = useMemo( () => {
		if ( ! data ) {
			return null;
		}
		const nodes = layoutTree(
			buildFamilyTree( family, data.families ),
			GAPS
		);
		const xs = nodes.map( ( node ) => node.x );
		const ys = nodes.map( ( node ) => node.y );
		// Labels reach half a column either side of their word.
		const left =
			Math.min( ...xs, -MIN_WIDTH / 2 ) - SIBLING_GAP / 2 - MARGIN;
		const right =
			Math.max( ...xs, MIN_WIDTH / 2 ) + SIBLING_GAP / 2 + MARGIN;
		// The head's label is below it, and the others' are above.
		const top = Math.min( ...ys ) - LABEL_SPACE - MARGIN;
		const bottom = LABEL_SPACE + MARGIN;
		return {
			nodes,
			byId: Object.fromEntries(
				nodes.map( ( node ) => [ node.id, node ] )
			),
			bounds: [ left, top, right - left, bottom - top ],
		};
	}, [ data, family ] );

	// The selected word's roots other than the one it hangs from.
	const otherRoots = useMemo(
		() =>
			layout
				? placeOtherRoots( strongs, data.families, layout.nodes, GAPS )
				: [],
		[ data, layout, strongs ]
	);

	// So that Fit includes them.
	const bounds = useMemo( () => {
		if ( ! layout ) {
			return null;
		}
		const [ x, y, width, height ] = layout.bounds;
		const reach = SIBLING_GAP / 2 + MARGIN;
		const xs = otherRoots.map( ( root ) => root.x );
		const left = Math.min( x, ...xs.map( ( rootX ) => rootX - reach ) );
		const right = Math.max(
			x + width,
			...xs.map( ( rootX ) => rootX + reach )
		);
		const bottom = Math.max(
			y + height,
			...otherRoots.map( ( root ) => root.y + LABEL_SPACE + MARGIN )
		);
		return [ left, y, right - left, bottom - y ];
	}, [ layout, otherRoots ] );

	const { glideTo, stopGliding } = useTreeMotion( {
		svgRef,
		leaversRef,
		edgesClass: styles.edges,
		layout,
		bounds,
		strongs,
		viewBox,
		setViewBox,
	} );

	const hasCanvas = Boolean( layout && viewBox );

	// Wheel zoom has to be non-passive to stop the page scrolling.
	useEffect( () => {
		const svg = svgRef.current;
		if ( ! svg ) {
			return;
		}
		const onWheel = ( event ) => {
			event.preventDefault();
			stopGliding();
			const point = svg.createSVGPoint();
			point.x = event.clientX;
			point.y = event.clientY;
			const { x, y } = point.matrixTransform(
				svg.getScreenCTM().inverse()
			);
			const factor = Math.exp( event.deltaY * 0.002 );
			setViewBox( ( [ vx, vy, vw, vh ] ) => [
				x - ( x - vx ) * factor,
				y - ( y - vy ) * factor,
				vw * factor,
				vh * factor,
			] );
		};
		svg.addEventListener( 'wheel', onWheel, { passive: false } );
		return () => svg.removeEventListener( 'wheel', onWheel );
		// The svg only exists once there's a layout.
	}, [ hasCanvas, stopGliding ] );

	const onPointerDown = ( event ) => {
		if ( event.target.closest( 'a' ) ) {
			return;
		}
		stopGliding();
		dragRef.current = {
			x: event.clientX,
			y: event.clientY,
			viewBox,
			scale: 1 / svgRef.current.getScreenCTM().a,
		};
		event.currentTarget.setPointerCapture( event.pointerId );
	};

	const onPointerMove = ( event ) => {
		const drag = dragRef.current;
		if ( ! drag ) {
			return;
		}
		const [ vx, vy, vw, vh ] = drag.viewBox;
		setViewBox( [
			vx - ( event.clientX - drag.x ) * drag.scale,
			vy - ( event.clientY - drag.y ) * drag.scale,
			vw,
			vh,
		] );
	};

	const onPointerUp = () => {
		dragRef.current = null;
	};

	const goTo = ( strongsNumber ) => {
		// The hovered word may not be in the new tree to be left.
		setHovered( null );
		if ( strongsNumber === strongs ) {
			// There's nothing to centre until the data has loaded.
			if ( layout && viewBox ) {
				glideTo( centreOn( layout.byId[ strongs ], viewBox ) );
			}
			return;
		}
		setStrongs( strongsNumber );
	};
	// So that the drawing doesn't depend on the view.
	const goToRef = useRef( goTo );
	useEffect( () => {
		goToRef.current = goTo;
	} );

	const onSubmit = ( event ) => {
		event.preventDefault();
		const value = normalise( input );
		if ( value ) {
			goTo( value );
		}
	};

	const info = hovered || strongs;

	// The line from the hovered or selected word down to the ground. A root
	// from another family is shown by the selected word's lines.
	const path = useMemo( () => {
		const ids = new Set();
		let node = layout?.byId[ info ] || layout?.byId[ strongs ];
		while ( node ) {
			ids.add( node.id );
			node = layout.byId[ node.parent ];
		}
		return ids;
	}, [ layout, info, strongs ] );

	// So that hovering and panning don't redraw hundreds of words.
	const drawing = useMemo( () => {
		if ( ! layout ) {
			return null;
		}
		const word = ( strongsNumber ) =>
			data.dictionary[ strongsNumber ] || {};
		return (
			<>
				<g>
					<rect
						className={ styles.soil }
						x={ -1e6 }
						y={ 0 }
						width={ 2e6 }
						height={ 1e6 }
					/>
					<line
						className={ styles.ground }
						x1={ -1e6 }
						y1={ 0 }
						x2={ 1e6 }
						y2={ 0 }
					/>
				</g>
				<g className={ styles.edges }>
					{ layout.nodes
						.filter( ( node ) => node.parent )
						.map( ( node ) => {
							const parent = layout.byId[ node.parent ];
							return (
								<path
									key={ node.id }
									data-edge={ node.id }
									d={ stem( parent, node ) }
								/>
							);
						} ) }
					{ otherRoots.map( ( root ) => (
						<path
							key={ `${ strongs }-${ root.id }` }
							className={ styles.otherRoot }
							d={ stem( root, layout.byId[ strongs ] ) }
						/>
					) ) }
				</g>
				{ layout.nodes.map( ( node ) => {
					const radius = nodeRadius(
						data.families[ node.id ]?.count
					);
					const isHead = node.depth === 0;
					const isSelected = node.id === strongs;
					const label = `${ node.id } ${ stripPointing(
						word( node.id ).lemma || ''
					) }`;
					return (
						<a
							key={ node.id }
							href={ `?strongs=${ node.id }` }
							className={ styles.node }
							data-node={ node.id }
							transform={ `translate(${ node.x },${ node.y })` }
							data-soil={ isHead || undefined }
							onClick={ ( event ) => {
								event.preventDefault();
								goToRef.current( node.id );
							} }
							onPointerEnter={ () => setHovered( node.id ) }
							onPointerLeave={ () => setHovered( null ) }
						>
							<circle
								r={ isSelected ? radius + 4 : radius }
								fill={ getStrongsColor(
									parseInt( node.id.substring( 1 ), 10 )
								) }
							/>
							<text
								className={ classnames(
									styles.label,
									isSelected && styles.selectedLabel
								) }
								y={ ( isHead ? 1 : -1 ) * ( radius + 10 ) }
								textAnchor="middle"
								dominantBaseline={ isHead ? 'hanging' : 'auto' }
							>
								{ label }
							</text>
						</a>
					);
				} ) }
				{ otherRoots
					.filter( ( root ) => ! root.isInTree )
					.map( ( root ) => {
						const radius = nodeRadius(
							data.families[ root.id ].count
						);
						return (
							<a
								key={ `${ strongs }-${ root.id }` }
								href={ `?strongs=${ root.id }` }
								className={ classnames(
									styles.node,
									styles.otherRoot
								) }
								data-root={ root.id }
								transform={ `translate(${ root.x },${ root.y })` }
								data-soil={ root.y >= 0 || undefined }
								onClick={ ( event ) => {
									event.preventDefault();
									goToRef.current( root.id );
								} }
								onPointerEnter={ () => setHovered( root.id ) }
								onPointerLeave={ () => setHovered( null ) }
							>
								<circle
									r={ radius }
									fill={ getStrongsColor(
										parseInt( root.id.substring( 1 ), 10 )
									) }
								/>
								<text
									className={ styles.label }
									y={ radius + 10 }
									textAnchor="middle"
									dominantBaseline="hanging"
								>
									{ `${ root.id } ${ stripPointing(
										word( root.id ).lemma || ''
									) }` }
								</text>
							</a>
						);
					} ) }
			</>
		);
	}, [ layout, data, strongs, otherRoots ] );

	const word = ( strongsNumber ) => data?.dictionary[ strongsNumber ] || {};
	const infoWord = word( info );
	const infoRoots = data?.families[ info ]?.roots || [];

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../">
					sync.bible
				</a>
				<h1 className={ styles.title }>Word tree</h1>
				<form className={ styles.controls } onSubmit={ onSubmit }>
					<label>
						Strong&apos;s number{ ' ' }
						<input
							className={ styles.input }
							value={ input }
							onChange={ ( event ) =>
								setInput( event.target.value )
							}
							placeholder="G26"
							size={ 7 }
						/>
					</label>
					{ layout && (
						<span className={ styles.count }>
							{ layout.nodes.length }{ ' ' }
							{ layout.nodes.length === 1 ? 'word' : 'words' }
						</span>
					) }
					<button
						type="button"
						className={ styles.button }
						onClick={ () => layout && glideTo( bounds ) }
					>
						Fit
					</button>
				</form>
			</header>

			{ error && <p className={ styles.message }>{ error }</p> }
			{ ! data && ! error && (
				<p className={ styles.message }>Loading…</p>
			) }

			{ layout && (
				<svg
					ref={ svgRef }
					className={ styles.canvas }
					viewBox={ ( viewBox || bounds ).join( ' ' ) }
					onPointerDown={ onPointerDown }
					onPointerMove={ onPointerMove }
					onPointerUp={ onPointerUp }
					onPointerCancel={ onPointerUp }
				>
					{ drawing }
					<g
						ref={ leaversRef }
						className={ styles.leavers }
						aria-hidden="true"
					/>
					<g className={ styles.path } aria-hidden="true">
						{ path.has( strongs ) &&
							otherRoots.map( ( root ) => (
								<path
									key={ `${ strongs }-${ root.id }` }
									className={ styles.otherRoot }
									d={ stem( root, layout.byId[ strongs ] ) }
								/>
							) ) }
						{ [ ...path ].map( ( id ) => {
							const node = layout.byId[ id ];
							const parent = layout.byId[ node.parent ];
							return (
								parent && (
									<path
										key={ id }
										d={ stem( parent, node ) }
									/>
								)
							);
						} ) }
						{ [ ...path ].map( ( id ) => {
							const node = layout.byId[ id ];
							return (
								<circle
									key={ id }
									cx={ node.x }
									cy={ node.y }
									r={
										nodeRadius(
											data.families[ id ]?.count
										) + ( id === strongs ? 4 : 0 )
									}
								/>
							);
						} ) }
					</g>
				</svg>
			) }

			{ data && (
				<aside
					// A new word starts at the top.
					key={ info }
					className={ classnames(
						styles.info,
						hovered && styles.passThrough
					) }
				>
					<h2>
						{ info }{ ' ' }
						<span className={ styles.lemma }>
							{ infoWord.lemma }
						</span>
					</h2>
					{ ( infoWord.translit || infoWord.xlit ) && (
						<p className={ styles.translit }>
							{ infoWord.translit || infoWord.xlit }
						</p>
					) }
					{ infoRoots.length > 0 && (
						<p className={ styles.relation }>
							{ infoRoots.length === 1 ? 'Root: ' : 'Roots: ' }
							{ infoRoots.map( ( root, index ) => (
								<Fragment key={ root }>
									{ index > 0 && ', ' }
									<a
										href={ `?strongs=${ root }` }
										onClick={ ( event ) => {
											event.preventDefault();
											goTo( root );
										} }
									>
										{ root }{ ' ' }
										{ stripPointing(
											word( root ).lemma || ''
										) }
									</a>
								</Fragment>
							) ) }
						</p>
					) }
					{ infoWord.strongs_def && <p>{ infoWord.strongs_def }</p> }
					{ infoWord.kjv_def && (
						<p>
							<strong>KJV:</strong> { infoWord.kjv_def }
						</p>
					) }
					{ infoWord.derivation && (
						<p>
							<strong>Derivation:</strong> { infoWord.derivation }
						</p>
					) }
					<p className={ styles.legend }>
						Every word in the { family } family. Each grows up from
						its first root in the family, and the selected word
						shows all its roots.
					</p>
				</aside>
			) }
		</div>
	);
}
