// External
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	buildBranchIndex,
	buildWordTree,
	layoutTree,
} from '../lib/word-tree.js';
import { getStrongsColor } from '../components/strongs-color.js';
import stripPointing from '../lib/strip-pointing.js';
import styles from './styles.module.scss';

const MAX_DEPTH = 6;
// Room between levels for a word's label, which runs up or down the page.
const LEVEL_GAP = 150;
const SIBLING_GAP = 18;
const LABEL_SPACE = 130;
const MARGIN = 40;

// A stem that leaves one word vertically and curves into the next.
const stem = ( from, to ) => {
	const middle = ( from.y + to.y ) / 2;
	return `M${ from.x },${ from.y }C${ from.x },${ middle } ${ to.x },${ middle } ${ to.x },${ to.y }`;
};

const normalise = ( value ) => {
	const match = value
		.trim()
		.toUpperCase()
		.match( /^([GH])0*(\d+)$/ );
	return match ? match[ 1 ] + match[ 2 ] : null;
};

const readUrl = () => {
	const params = new URLSearchParams( window.location.search );
	const depth = parseInt( params.get( 'depth' ), 10 );
	return {
		strongs: normalise( params.get( 'strongs' ) || '' ) || 'G26',
		depth: isNaN( depth ) ? 2 : Math.min( Math.max( depth, 0 ), MAX_DEPTH ),
	};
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
	const [ { strongs, depth }, setState ] = useState( readUrl );
	const [ input, setInput ] = useState( strongs );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ hovered, setHovered ] = useState( null );
	const [ viewBox, setViewBox ] = useState( null );
	const svgRef = useRef();
	const dragRef = useRef( null );

	useEffect( () => {
		Promise.all( [
			fetchJson( 'strongsObjectWithFamilies' ),
			fetchJson( 'strongsDictionary' ),
		] )
			.then( ( [ families, dictionary ] ) =>
				setData( {
					families,
					dictionary,
					branches: buildBranchIndex( families ),
				} )
			)
			.catch( ( err ) => setError( err.message ) );
	}, [] );

	// Keep the address bar in step, so a tree can be shared or bookmarked.
	// The first visit replaces, so Back leaves the page rather than going to
	// the same tree without its query string.
	const visitedRef = useRef( false );
	useEffect( () => {
		const url = `?strongs=${ strongs }&depth=${ depth }`;
		if ( window.location.search !== url ) {
			window.history[ visitedRef.current ? 'pushState' : 'replaceState' ](
				null,
				'',
				url
			);
		}
		visitedRef.current = true;
		setInput( strongs );
	}, [ strongs, depth ] );

	useEffect( () => {
		const onPopState = () => setState( readUrl() );
		window.addEventListener( 'popstate', onPopState );
		return () => window.removeEventListener( 'popstate', onPopState );
	}, [] );

	const layout = useMemo( () => {
		if ( ! data ) {
			return null;
		}
		const tree = buildWordTree(
			strongs,
			depth,
			data.families,
			data.branches
		);
		const nodes = layoutTree( tree, {
			levelGap: LEVEL_GAP,
			siblingGap: SIBLING_GAP,
		} );
		const xs = nodes.map( ( node ) => node.x );
		const ys = nodes.map( ( node ) => node.y );
		// Leave room for the starting word's label, which sits to its right.
		const left = Math.min( ...xs, -160 ) - MARGIN;
		const right = Math.max( ...xs, 160 ) + MARGIN;
		const top =
			Math.min( ...ys ) - ( Math.min( ...ys ) < 0 ? LABEL_SPACE : 60 );
		const bottom =
			Math.max( ...ys ) + ( Math.max( ...ys ) > 0 ? LABEL_SPACE : 60 );
		return {
			nodes,
			byId: Object.fromEntries(
				nodes.map( ( node ) => [ node.id, node ] )
			),
			bounds: [ left, top, right - left, bottom - top ],
		};
	}, [ data, strongs, depth ] );

	// Fit the whole tree whenever it changes.
	useEffect( () => {
		if ( layout ) {
			setViewBox( layout.bounds );
		}
	}, [ layout ] );

	const hasCanvas = Boolean( layout && viewBox );

	// Wheel zoom has to be non-passive to stop the page scrolling.
	useEffect( () => {
		const svg = svgRef.current;
		if ( ! svg ) {
			return;
		}
		const onWheel = ( event ) => {
			event.preventDefault();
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
		// The svg only exists once there's a view box, a render after the layout.
	}, [ hasCanvas ] );

	const onPointerDown = ( event ) => {
		if ( event.target.closest( 'a' ) ) {
			return;
		}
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

	const goTo = ( strongsNumber ) =>
		setState( ( state ) => ( { ...state, strongs: strongsNumber } ) );

	const onSubmit = ( event ) => {
		event.preventDefault();
		const value = normalise( input );
		if ( value ) {
			goTo( value );
		}
	};

	// The words between the start and the hovered word.
	const path = useMemo( () => {
		const ids = new Set();
		let node = layout && hovered && layout.byId[ hovered ];
		while ( node ) {
			ids.add( node.id );
			node = layout.byId[ node.parent ];
		}
		return ids;
	}, [ layout, hovered ] );

	// The tree itself only changes with the layout, so hovering and panning
	// don't redraw thousands of words.
	const drawing = useMemo( () => {
		if ( ! layout ) {
			return null;
		}
		const word = ( strongsNumber ) =>
			data.dictionary[ strongsNumber ] || {};
		return (
			<>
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
				<g className={ styles.edges }>
					{ layout.nodes
						.filter( ( node ) => node.parent )
						.map( ( node ) => {
							const parent = layout.byId[ node.parent ];
							return (
								<path
									key={ node.id }
									d={ stem( parent, node ) }
									className={
										node.relation === 'root'
											? styles.rootEdge
											: styles.branchEdge
									}
								/>
							);
						} ) }
				</g>
				{ layout.nodes.map( ( node ) => {
					const up = node.side === 'up';
					const radius = nodeRadius(
						data.families[ node.id ]?.count
					);
					const isStart = node.depth === 0;
					const label = `${ node.id } ${ stripPointing(
						word( node.id ).lemma || ''
					) }`;
					return (
						<a
							key={ node.id }
							href={ `?strongs=${ node.id }&depth=${ depth }` }
							className={ styles.node }
							data-side={ node.side || undefined }
							onClick={ ( event ) => {
								event.preventDefault();
								setState( ( state ) => ( {
									...state,
									strongs: node.id,
								} ) );
							} }
							onPointerEnter={ () => setHovered( node.id ) }
							onPointerLeave={ () => setHovered( null ) }
						>
							<circle
								cx={ node.x }
								cy={ node.y }
								r={ isStart ? radius + 4 : radius }
								fill={ getStrongsColor(
									parseInt( node.id.substring( 1 ), 10 )
								) }
							/>
							{ isStart ? (
								<text
									className={ styles.startLabel }
									x={ radius + 10 }
									y={ 0 }
									dominantBaseline="middle"
								>
									{ label }
								</text>
							) : (
								<text
									className={ styles.label }
									transform={ `translate(${ node.x },${ node.y }) rotate(-90)` }
									x={ up ? radius + 4 : -( radius + 4 ) }
									textAnchor={ up ? 'start' : 'end' }
									dominantBaseline="middle"
								>
									{ label }
								</text>
							) }
						</a>
					);
				} ) }
			</>
		);
	}, [ layout, data, depth ] );

	const word = ( strongsNumber ) => data?.dictionary[ strongsNumber ] || {};
	const info = hovered || strongs;
	const infoWord = word( info );
	const infoNode = layout?.byId[ info ];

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
					<label>
						Depth{ ' ' }
						<input
							type="range"
							min={ 0 }
							max={ MAX_DEPTH }
							value={ depth }
							onChange={ ( event ) =>
								setState( ( state ) => ( {
									...state,
									depth: parseInt( event.target.value, 10 ),
								} ) )
							}
						/>{ ' ' }
						<output className={ styles.depth }>{ depth }</output>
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
						onClick={ () => layout && setViewBox( layout.bounds ) }
					>
						Fit
					</button>
				</form>
			</header>

			{ error && <p className={ styles.message }>{ error }</p> }
			{ ! data && ! error && (
				<p className={ styles.message }>Loading…</p>
			) }

			{ layout && viewBox && (
				<svg
					ref={ svgRef }
					className={ styles.canvas }
					viewBox={ viewBox.join( ' ' ) }
					onPointerDown={ onPointerDown }
					onPointerMove={ onPointerMove }
					onPointerUp={ onPointerUp }
					onPointerCancel={ onPointerUp }
				>
					{ drawing }
					<g className={ styles.path } aria-hidden="true">
						{ [ ...path ].map( ( id ) => {
							const node = layout.byId[ id ];
							const parent = layout.byId[ node.parent ];
							return (
								parent && (
									<path
										key={ id }
										d={ stem( parent, node ) }
										className={
											node.relation === 'root'
												? styles.rootEdge
												: styles.branchEdge
										}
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
										) + ( node.depth ? 0 : 4 )
									}
								/>
							);
						} ) }
					</g>
				</svg>
			) }

			{ data && (
				<aside className={ styles.info }>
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
					{ infoNode && infoNode.depth > 0 && (
						<p className={ styles.relation }>
							{ infoNode.relation === 'root'
								? `A root of ${ infoNode.parent }`
								: `A branch of ${ infoNode.parent }` }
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
						<svg width="28" height="8" aria-hidden="true">
							<line
								x1="0"
								y1="4"
								x2="28"
								y2="4"
								className={ styles.branchEdge }
							/>
						</svg>{ ' ' }
						branch (comes from the word nearer the ground)
						<br />
						<svg width="28" height="8" aria-hidden="true">
							<line
								x1="0"
								y1="4"
								x2="28"
								y2="4"
								className={ styles.rootEdge }
							/>
						</svg>{ ' ' }
						root (the word nearer the ground comes from it)
					</p>
				</aside>
			) }
		</div>
	);
}
