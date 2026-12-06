// External
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	buildBranchIndex,
	buildWordTree,
	layoutRadial,
} from '../lib/word-tree.js';
import { getStrongsColor } from '../components/strongs-color.js';
import stripPointing from '../lib/strip-pointing.js';
import styles from './styles.module.scss';

const MAX_DEPTH = 6;
const LABEL_SPACE = 180;
const MIN_RING = 120;
// Room given to each outermost word along the circle.
const ARC_PER_LEAF = 16;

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
		const first = layoutRadial( tree, 1 );
		const deepest = Math.max( ...first.map( ( node ) => node.depth ) );
		const parents = new Set( first.map( ( node ) => node.parent ) );
		const leaves = first.filter(
			( node ) => node.depth > 0 && ! parents.has( node.id )
		).length;
		const ring = Math.max(
			MIN_RING,
			( leaves * ARC_PER_LEAF ) / ( 2 * Math.PI * ( deepest || 1 ) )
		);
		const nodes = layoutRadial( tree, ring );
		return {
			nodes,
			byId: Object.fromEntries(
				nodes.map( ( node ) => [ node.id, node ] )
			),
			extent: deepest * ring + LABEL_SPACE,
		};
	}, [ data, strongs, depth ] );

	// Fit the whole tree whenever it changes.
	useEffect( () => {
		if ( layout ) {
			const { extent } = layout;
			setViewBox( [ -extent, -extent, extent * 2, extent * 2 ] );
		}
	}, [ layout ] );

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
	}, [ layout ] );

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
				<g className={ styles.edges }>
					{ layout.nodes
						.filter( ( node ) => node.parent )
						.map( ( node ) => {
							const parent = layout.byId[ node.parent ];
							return (
								<line
									key={ node.id }
									x1={ parent.x }
									y1={ parent.y }
									x2={ node.x }
									y2={ node.y }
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
					const degrees = ( node.angle * 180 ) / Math.PI;
					const flip = degrees > 90 && degrees < 270;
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
									x={ 0 }
									y={ radius + 24 }
									textAnchor="middle"
								>
									{ label }
								</text>
							) : (
								<text
									className={ styles.label }
									transform={ `translate(${ node.x },${
										node.y
									}) rotate(${
										flip ? degrees + 180 : degrees
									})` }
									x={ flip ? -( radius + 4 ) : radius + 4 }
									textAnchor={ flip ? 'end' : 'start' }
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
						onClick={ () =>
							layout &&
							setViewBox( [
								-layout.extent,
								-layout.extent,
								layout.extent * 2,
								layout.extent * 2,
							] )
						}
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
									<line
										key={ id }
										x1={ parent.x }
										y1={ parent.y }
										x2={ node.x }
										y2={ node.y }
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
						branch (derived from the inner word)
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
						root (the inner word comes from it)
					</p>
				</aside>
			) }
		</div>
	);
}
