// External
import classnames from 'classnames';
import tinycolor from 'tinycolor2';
import {
	Fragment,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

// Internal
import { getBranches, getFamilyOf, layoutWords } from '../lib/word-tree.js';
import {
	addWord,
	parseStrongs,
	clearWords,
	readWords,
	removeWord,
	writeWords,
} from '../lib/word-list.js';
import { getStrongsColor } from '../components/strongs-color.js';
import DeleteForever from '../components/svg/delete-forever';
import CenterFocusWeak from '../components/svg/center-focus-weak';
import RemoveSvg from '../components/svg/remove';
import stripPointing from '../lib/strip-pointing.js';
import { centreOn } from '../lib/word-tree-motion.js';
import { blendId, stem } from './stem.js';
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
// Room between a word and its details, and around the edge of the tree.
const INFO_GAP = 24;
const INFO_MARGIN = 16;
// The details' widest, and how narrow they may get to fit beside a word.
const INFO_WIDTH = 480;
const INFO_MIN_WIDTH = 260;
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
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ hovered, setHovered ] = useState( null );
	// A number typed to start again, once every word is cleared.
	const [ typed, setTyped ] = useState( '' );
	const [ viewBox, setViewBox ] = useState( null );
	const svgRef = useRef();
	const leaversRef = useRef();
	const infoRef = useRef();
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
	// The words from each word, found once for all.
	const branches = useMemo(
		() => data && getBranches( data.families ),
		[ data ]
	);

	const layout = useMemo( () => {
		if ( ! data || ! words.length ) {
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

	const onStart = ( event ) => {
		event.preventDefault();
		const value = parseStrongs( typed );
		if ( value ) {
			setTyped( '' );
			goTo( value );
		}
	};
	// So that the drawing doesn't depend on the view.
	const goToRef = useRef( goTo );
	useEffect( () => {
		goToRef.current = goTo;
	} );

	// Details only of the word the mouse is on.
	const info = hovered;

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
						<Fragment key={ id }>
							{ /* From the root's colour to the word's. */ }
							<linearGradient
								id={ blendId( id ) }
								gradientUnits="userSpaceOnUse"
								x1={ 0 }
								x2={ 0 }
								y1={ layout.byId[ root ].y }
								y2={ layout.byId[ end ].y }
							>
								<stop stopColor={ wordColor( root ) } />
								<stop
									offset={ 1 }
									stopColor={ wordColor( end ) }
								/>
							</linearGradient>
							<path
								data-edge={ id }
								// The stem of the word, down to its root. Its
								// copy when it fades out has no blend, so falls
								// back to the word's colour.
								stroke={ `url(#${ blendId( id ) }) ${ wordColor(
									end
								) }` }
								d={ stem(
									layout.byId[ root ],
									layout.byId[ end ]
								) }
							/>
						</Fragment>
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
	// Sits the details beside their word, kept within the tree. Words are
	// moved without rendering, so while they move it follows them each frame.
	useLayoutEffect( () => {
		const panel = infoRef.current;
		const svg = svgRef.current;
		if ( ! panel || ! svg ) {
			return;
		}
		let frame;
		let frames = 0;
		const place = () => {
			const area = svg.getBoundingClientRect();
			const page = panel.offsetParent.getBoundingClientRect();
			const dot = svg
				.querySelector( `[data-node="${ info }"] circle` )
				?.getBoundingClientRect();
			let left = area.left + INFO_MARGIN;
			let top;
			if ( dot ) {
				// To the right of the word, or to its left if there's more
				// room there, narrowed to fit if need be.
				const roomRight =
					area.right - INFO_MARGIN - dot.right - INFO_GAP;
				const roomLeft = dot.left - INFO_GAP - area.left - INFO_MARGIN;
				const isRight =
					roomRight >= INFO_WIDTH || roomRight >= roomLeft;
				const room = isRight ? roomRight : roomLeft;
				panel.style.width = `${ Math.max(
					Math.min( room, INFO_WIDTH ),
					INFO_MIN_WIDTH
				) }px`;
				left = isRight
					? dot.right + INFO_GAP
					: dot.left - INFO_GAP - panel.offsetWidth;
				top = dot.top + dot.height / 2 - INFO_GAP;
			}
			const width = panel.offsetWidth;
			const height = panel.offsetHeight;
			top ??= area.bottom - INFO_MARGIN - height;
			const clamp = ( value, min, max ) =>
				Math.max( min, Math.min( value, max ) );
			left = clamp(
				left,
				area.left + INFO_MARGIN,
				area.right - INFO_MARGIN - width
			);
			top = clamp(
				top,
				area.top + INFO_MARGIN,
				area.bottom - INFO_MARGIN - height
			);
			panel.style.left = `${ left - page.left }px`;
			panel.style.top = `${ top - page.top }px`;
			frames++;
			// The words may only start moving after this.
			if ( frames < 3 || svg.hasAttribute( 'data-moving' ) ) {
				frame = requestAnimationFrame( place );
			}
		};
		place();
		window.addEventListener( 'resize', place );
		return () => {
			cancelAnimationFrame( frame );
			window.removeEventListener( 'resize', place );
		};
	} );

	const infoRoots = data?.families[ info ]?.roots || [];
	const infoBranches = branches?.[ info ] || [];
	// Links that add each word to the tree.
	const wordLinks = ( ids ) =>
		ids.map( ( id, index ) => (
			<Fragment key={ id }>
				{ index > 0 && ', ' }
				<a
					href={ `?strongs=${ id }` }
					onClick={ ( event ) => {
						event.preventDefault();
						goTo( id );
					} }
				>
					{ id } { stripPointing( word( id ).lemma || '' ) }
				</a>
			</Fragment>
		) );

	return (
		<div className={ styles.page }>
			<header className={ styles.header }>
				<a className={ styles.home } href="../" title="sync.bible">
					<img src="../syncbible.svg" alt="sync.bible" />
				</a>
				<h1 className={ styles.title }>Word tree</h1>
				{ data && ! words.length && (
					<form className={ styles.start } onSubmit={ onStart }>
						<label>
							Strong&apos;s number{ ' ' }
							<input
								value={ typed }
								onChange={ ( event ) =>
									setTyped( event.target.value )
								}
								placeholder="G26"
								size={ 7 }
								autoFocus
							/>
						</label>
					</form>
				) }
				{ data && words.length > 0 && (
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
					</ul>
				) }
				{ data && words.length > 0 && (
					// The main app's button for clearing a list.
					<button
						type="button"
						className={ styles.iconButton }
						title="Clear"
						aria-label="Clear"
						onClick={ () => show( clearWords( list ) ) }
					>
						<DeleteForever />
					</button>
				) }
				<div className={ styles.controls }>
					{ layout && (
						<span className={ styles.count }>
							{ wordCount } { wordCount === 1 ? 'word' : 'words' }
						</span>
					) }
				</div>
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

			{ layout && (
				<button
					type="button"
					className={ classnames( styles.iconButton, styles.fit ) }
					title="Fit"
					aria-label="Fit"
					onClick={ () => glideTo( layout.bounds ) }
				>
					<CenterFocusWeak />
				</button>
			) }

			{ data && info && (
				<aside
					ref={ infoRef }
					// A new word starts at the top.
					key={ info }
					className={ classnames( styles.info, styles.passThrough ) }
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
							{ wordLinks( infoRoots ) }
						</p>
					) }
					{ infoBranches.length > 0 && (
						<p className={ styles.relation }>
							{ infoBranches.length === 1
								? 'Branch: '
								: 'Branches: ' }
							{ wordLinks( infoBranches ) }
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
