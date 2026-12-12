// External
import classnames from 'classnames';
import tinycolor from 'tinycolor2';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

// Internal
import { getFamilyOf, layoutWords } from '../lib/word-tree.js';
import {
	addWord,
	clearWords,
	parseStrongs,
	readWords,
	removeWord,
	writeWords,
} from '../lib/word-list.js';
import { getStrongsColor } from '../components/strongs-color.js';
import RemoveSvg from '../components/svg/remove';
import stripPointing from '../lib/strip-pointing.js';
import { centreOn } from '../lib/word-tree-motion.js';
import { stem } from './stem.js';
import { useTreeMotion } from './use-tree-motion.js';
import styles from './styles.module.scss';

// Room between levels for a word's label.
const LEVEL_GAP = 150;
// Wide enough for a word's label, its number over its lemma, centred on it.
const SIBLING_GAP = 80;
const GAPS = { levelGap: LEVEL_GAP, siblingGap: SIBLING_GAP };
// Height of a label above or below its word.
const LABEL_SPACE = 45;
const MARGIN = 40;
// Room for the label of a word on its own.
const MIN_WIDTH = 360;

const readUrl = () => readWords( window.location.search );

const fetchJson = async ( name ) => {
	const response = await fetch( `../data/${ name }.json` );
	if ( ! response.ok ) {
		throw new Error( `Couldn't load ${ name }` );
	}
	return response.json();
};

const nodeRadius = ( count = 1 ) => Math.min( 5 + Math.sqrt( count ) / 3, 16 );

const wordColor = ( strongsNumber ) =>
	getStrongsColor( parseInt( strongsNumber.substring( 1 ), 10 ) );

export default function WordTree() {
	// The words to show, and the one chosen last.
	const [ list, setList ] = useState( readUrl );
	const { words, current: strongs } = list;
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
		const url = writeWords( list );
		if ( window.location.search !== url ) {
			window.history[ visitedRef.current ? 'pushState' : 'replaceState' ](
				null,
				'',
				url
			);
		}
		visitedRef.current = true;
		setInput( list.current );
	}, [ list ] );

	useEffect( () => {
		const onPopState = () => {
			// The hovered word may not be in the new tree to be left.
			setHovered( null );
			setList( readUrl() );
		};
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	// Only changes with the words shown, so that it's not drawn again for
	// going back to one.
	const layout = useMemo( () => {
		if ( ! data ) {
			return null;
		}
		const { nodes, edges } = layoutWords( words, data.families, GAPS );
		const xs = nodes.map( ( node ) => node.x );
		const ys = nodes.map( ( node ) => node.y );
		// Labels reach half a column either side of their word.
		const left =
			Math.min( ...xs, -MIN_WIDTH / 2 ) - SIBLING_GAP / 2 - MARGIN;
		const right =
			Math.max( ...xs, MIN_WIDTH / 2 ) + SIBLING_GAP / 2 + MARGIN;
		// Labels are above most words, but below those on the ground.
		const top = Math.min( ...ys ) - LABEL_SPACE - MARGIN;
		const bottom = Math.max( ...ys ) + LABEL_SPACE + MARGIN;
		return {
			nodes,
			edges,
			byId: Object.fromEntries(
				nodes.map( ( node ) => [ node.id, node ] )
			),
			bounds: [ left, top, right - left, bottom - top ],
		};
	}, [ data, words ] );

	const { glideTo, stopGliding } = useTreeMotion( {
		svgRef,
		leaversRef,
		edgesClass: styles.edges,
		layout,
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

	const show = ( newList ) => {
		// The hovered word may not be in the new tree to be left.
		setHovered( null );
		if ( writeWords( newList ) === writeWords( list ) ) {
			// There's nothing to centre until the data has loaded.
			if ( layout && viewBox ) {
				glideTo( centreOn( layout.byId[ strongs ], viewBox ) );
			}
			return;
		}
		setList( newList );
	};
	const goTo = ( strongsNumber ) => show( addWord( list, strongsNumber ) );
	// So that the drawing doesn't depend on the view.
	const goToRef = useRef( goTo );
	useEffect( () => {
		goToRef.current = goTo;
	} );

	const onSubmit = ( event ) => {
		event.preventDefault();
		const value = parseStrongs( input );
		if ( value ) {
			// Typing a word starts again from it.
			show( { words: [ value ], current: value } );
		}
	};

	const info = hovered || strongs;

	// The lines from the hovered word down to the ground, and to its roots.
	const path = useMemo( () => {
		const ids = new Set();
		if ( ! layout ) {
			return { ids, edges: [] };
		}
		const ends = layout.byId[ hovered ] ? [ hovered ] : [];
		ends.forEach( ( end ) => {
			let node = layout.byId[ end ];
			while ( node ) {
				ids.add( node.id );
				node = layout.byId[ node.parent ];
			}
		} );
		return {
			ids,
			edges: layout.edges.filter(
				( { root, word } ) =>
					( ids.has( word ) &&
						layout.byId[ word ].parent === root ) ||
					( ids.has( root ) &&
						layout.byId[ root ].parent === word ) ||
					ends.includes( word )
			),
		};
	}, [ layout, hovered ] );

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
					{ layout.edges.map( ( { id, root, word: end } ) => (
						<path
							key={ id }
							data-edge={ id }
							// The stem of the word, down to its root.
							stroke={ wordColor( end ) }
							d={ stem(
								layout.byId[ root ],
								layout.byId[ end ]
							) }
						/>
					) ) }
				</g>
				{ layout.nodes.map( ( node ) => {
					const radius = nodeRadius(
						data.families[ node.id ]?.count
					);
					// Those below ground or with a stem above them.
					const isLabelBelow = node.depth === 0 || node.isStandIn;
					const isListed = words.includes( node.id );
					const lemma = stripPointing( word( node.id ).lemma || '' );
					return (
						<a
							key={ node.id }
							href={ `?strongs=${ node.id }` }
							className={ styles.node }
							data-node={ node.id }
							transform={ `translate(${ node.x },${ node.y })` }
							data-soil={ node.y >= 0 || undefined }
							onClick={ ( event ) => {
								event.preventDefault();
								goToRef.current( node.id );
							} }
							onPointerEnter={ () => setHovered( node.id ) }
							onPointerLeave={ () => setHovered( null ) }
						>
							<circle
								className={
									isListed ? styles.picked : undefined
								}
								r={ radius }
								fill={ wordColor( node.id ) }
							/>
							<text
								className={ classnames(
									styles.label,
									isListed && styles.selectedLabel
								) }
								y={
									( isLabelBelow ? 1 : -1 ) * ( radius + 10 )
								}
								textAnchor="middle"
								dominantBaseline={
									isLabelBelow ? 'hanging' : 'auto'
								}
							>
								{ /* The number over the lemma. */ }
								<tspan
									x={ 0 }
									dy={ isLabelBelow ? 0 : '-1.2em' }
								>
									{ node.id }
								</tspan>
								<tspan x={ 0 } dy="1.2em">
									{ lemma }
								</tspan>
							</text>
						</a>
					);
				} ) }
			</>
		);
	}, [ layout, data, words ] );

	const word = ( strongsNumber ) => data?.dictionary[ strongsNumber ] || {};
	const infoWord = word( info );
	const wordCount = layout?.nodes.filter(
		( node ) => ! node.isStandIn
	).length;
	const families = data
		? [
				...new Set(
					words.map( ( id ) => getFamilyOf( id, data.families ) )
				),
		  ]
		: [];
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
							{ wordCount } { wordCount === 1 ? 'word' : 'words' }
						</span>
					) }
					<button
						type="button"
						className={ styles.button }
						onClick={ () => layout && glideTo( layout.bounds ) }
					>
						Fit
					</button>
				</form>
				{ data && words.length > 1 && (
					<ul className={ styles.words }>
						{ words.map( ( id ) => {
							const colour = wordColor( id );
							return (
								<li
									key={ id }
									className={ styles.pill }
									style={ {
										background: colour,
										color: tinycolor( colour ).isDark()
											? '#fff'
											: '#000',
									} }
								>
									<button
										type="button"
										aria-current={ id === strongs }
										onClick={ () => goTo( id ) }
									>
										{ stripPointing(
											word( id ).lemma || ''
										) }{ ' ' }
										{ id }
									</button>
									<button
										type="button"
										className={ styles.removePill }
										title={ `Remove ${ id }` }
										aria-label={ `Remove ${ id }` }
										onClick={ () =>
											show( removeWord( list, id ) )
										}
									>
										<RemoveSvg />
									</button>
								</li>
							);
						} ) }
						<li>
							<button
								type="button"
								className={ styles.button }
								onClick={ () => show( clearWords( list ) ) }
							>
								Clear
							</button>
						</li>
					</ul>
				) }
			</header>

			{ error && <p className={ styles.message }>{ error }</p> }
			{ ! data && ! error && (
				<p className={ styles.message }>Loading…</p>
			) }

			{ layout && (
				<svg
					ref={ svgRef }
					className={ styles.canvas }
					viewBox={ ( viewBox || layout.bounds ).join( ' ' ) }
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
						{ path.edges.map( ( { id, root, word: end } ) => (
							<path
								key={ id }
								d={ stem(
									layout.byId[ root ],
									layout.byId[ end ]
								) }
							/>
						) ) }
						{ [ ...path.ids ].map( ( id ) => {
							const node = layout.byId[ id ];
							return (
								<circle
									key={ id }
									cx={ node.x }
									cy={ node.y }
									r={ nodeRadius(
										data.families[ id ]?.count
									) }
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
						{ families.length === 1 ? 'Family: ' : 'Families: ' }
						{ families.join( ', ' ) }. Click a word to add it and
						its roots.
					</p>
				</aside>
			) }
		</div>
	);
}
