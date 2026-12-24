// Works out what's on the map, and where in the flat one.

// Internal
import { layoutMap } from '../lib/map-layout.js';
import { getRangeName } from '../lib/passages.js';
import { getReferenceText } from '../../lib/reference.js';
import { shortenWordings } from '../lib/verse-english.js';
import { getVerseMap } from '../lib/verse-map.js';
import { isStrongs } from '../../lib/word.js';
import { getRoom } from './node-looks.js';

// The least room between neighbouring words along the ring.
const WORD_GAP = 90;
const LABEL_GAP = 10;
// Far enough out for the words to be clear of the verse at the centre.
const MIN_RADIUS = 170;

// A verse on its own, with its words in a ring around it, clockwise from the top.
const layoutRing = ( [ verse, ...words ] ) => {
	const gaps = words.map( ( word, index ) => {
		const next = words[ ( index + 1 ) % words.length ];
		return (
			( getRoom( word ).width + getRoom( next ).width ) / 2 + LABEL_GAP
		);
	} );
	const radius = Math.max(
		MIN_RADIUS,
		( words.length * Math.max( WORD_GAP, ...gaps ) ) / ( 2 * Math.PI )
	);
	const placed = words.map( ( word, index ) => {
		const angle = ( index / words.length ) * 2 * Math.PI - Math.PI / 2;
		const y = radius * Math.sin( angle );
		return { ...word, x: radius * Math.cos( angle ), y, isAbove: y <= 0 };
	} );
	return [ { ...verse, x: 0, y: 0, isAbove: false }, ...placed ];
};

// The English for a word: what it's translated as in the open verses, or what it
// usually is if they don't say.
const getWordEnglish = ( strongs, translations, usualEnglish ) => {
	const wordings = [
		...new Set(
			translations.flatMap( ( words ) => words[ strongs ] || [] )
		),
	];
	if ( ! wordings.length ) {
		return { english: usualEnglish[ strongs ], isUsual: true };
	}
	return { english: shortenWordings( wordings ), wordings, isUsual: false };
};

// The map's nodes and lines, with what to show for each.
const getContents = ( {
	opened,
	getVerse,
	getVerses,
	getNearby,
	isRare,
	getPassages = ( map ) => map,
	getEnglish,
	usualEnglish,
} ) => {
	const map = getPassages(
		getVerseMap( { opened, getVerse, getVerses, getNearby, isRare } )
	);
	// What to say about an open word or verse that has nothing more to show.
	const getNote = ( { strongs, reference } ) => {
		if ( reference && ! getVerse( reference )?.length ) {
			return 'Not in this Hebrew and Greek text';
		}
		if ( strongs && getVerses( strongs ).length === 1 ) {
			return 'Only in this verse';
		}
		return null;
	};
	// What words are translated as in the open verses.
	const translations = map.nodes
		.filter( ( { reference, isOpen } ) => reference && isOpen )
		.map( ( { reference } ) => getEnglish( reference ) );
	const nodes = map.nodes.map( ( node ) => {
		if ( ! node.reference ) {
			return {
				...node,
				type: 'word',
				...getWordEnglish( node.strongs, translations, usualEnglish ),
			};
		}
		return {
			...node,
			type: 'verse',
			// A passage is named by its verses.
			label: node.range
				? getRangeName(
						getReferenceText( node.range.first ),
						node.range.first,
						node.range.last
				  )
				: getReferenceText( node.reference ),
		};
	} );
	const edges = map.edges.map( ( { word, verse, count, distance } ) => ( {
		id: `${ verse } ${ word }`,
		ends: [ verse, word ],
		word,
		count,
		distance,
	} ) );
	map.nodes.forEach( ( node ) => {
		const label = node.isOpen && getNote( node );
		if ( label ) {
			const id = `${ node.id } note`;
			nodes.push( { id, type: 'note', label } );
			edges.push( { id, ends: [ node.id, id ], word: node.id } );
		}
	} );
	return { nodes, edges };
};

// The nodes and lines as layoutMap takes them. GetFlags gives a node's isSettled
// and isFixed.
export const getLayoutParts = ( nodes, edges, getFlags = () => ( {} ) ) => ( {
	nodes: nodes.map( ( node ) => ( {
		id: node.id,
		x: node.x,
		y: node.y,
		...getRoom( node ),
		...getFlags( node ),
	} ) ),
	edges: edges.map( ( { ends } ) => ends ),
} );

// Lay out nodes that have places already. Options are layoutMap's others.
export const arrange = ( nodes, edges, getFlags, options ) => {
	const arranged = layoutMap( {
		...getLayoutParts( nodes, edges, getFlags ),
		...options,
	} );
	return nodes.map( ( node ) => ( { ...node, ...arranged.get( node.id ) } ) );
};

// Somewhere clear of the map for a node to join it, on the side of whatever it's
// joined to.
const getPlaceBeside = ( id, edges, places ) => {
	if ( ! places.size ) {
		return { x: 0, y: 0, isAbove: false };
	}
	const getMiddle = ( nodes ) => ( {
		x: nodes.reduce( ( sum, { x } ) => sum + x, 0 ) / nodes.length,
		y: nodes.reduce( ( sum, { y } ) => sum + y, 0 ) / nodes.length,
	} );
	const all = [ ...places.values() ];
	const joined = edges
		.filter( ( { ends } ) => ends.includes( id ) )
		.map( ( { ends } ) => places.get( ends.find( ( end ) => end !== id ) ) )
		.filter( Boolean );
	const middle = getMiddle( all );
	const side = joined.length ? getMiddle( joined ) : middle;
	const angle = Math.atan2( side.y - middle.y, side.x - middle.x );
	const distance =
		MIN_RADIUS +
		Math.max(
			...all.map( ( { x, y } ) =>
				Math.hypot( x - middle.x, y - middle.y )
			)
		);
	return {
		x: middle.x + distance * Math.cos( angle ),
		y: middle.y + distance * Math.sin( angle ),
		isAbove: false,
	};
};

// A word with the label it had before, as the verse that's from might have
// closed.
const keepLabel = ( node, before ) => {
	if ( ! before ) {
		return node;
	}
	const { english, wordings, isUsual } =
		node.isUsual && before.english ? before : node;
	return {
		...node,
		forms: before.forms || node.forms,
		english,
		wordings,
		isUsual,
	};
};

/**
 * Find a place for everything on the map.
 *
 * @param {Object}  contents The nodes and edges from getContents.
 * @param {Array}   previous The nodes that were on the map before, which stay
 *                           about where they are.
 * @param {string}  from     The id of the node that was opened or closed, which
 *                           new ones spread out from. It can be new itself.
 * @param {boolean=} isRough Whether there's more to add.
 * @return {Array} The nodes, with { x, y, isAbove, isPlaced }, where isAbove is
 *                 whether the label goes above the node, and isPlaced is
 *                 whether it's the last one dragged, and so stays there.
 */
const placeNodes = ( { nodes, edges }, previous, from, isRough = false ) => {
	const places = new Map( previous.map( ( node ) => [ node.id, node ] ) );
	if ( ! places.has( from ) && nodes.some( ( { id } ) => id === from ) ) {
		places.set( from, {
			...getPlaceBeside( from, edges, places ),
			isNew: true,
		} );
	}
	const added = nodes.filter( ( { id } ) => ! places.has( id ) );
	const keepPlaces = () =>
		nodes.map( ( node ) => {
			const place = places.get( node.id );
			const { x, y, isAbove, isPlaced } = place;
			return { ...keepLabel( node, place ), x, y, isAbove, isPlaced };
		} );
	if ( ! added.length && ! places.get( from )?.isNew ) {
		return keepPlaces();
	}

	// Away from the middle of the map, in a wider arc the more there are.
	const centre = places.get( from );
	const getMean = ( axis ) =>
		previous.reduce( ( sum, node ) => sum + node[ axis ], 0 ) /
		// A new map has nothing on it yet.
		( previous.length || 1 );
	const outwards = Math.atan2(
		centre.y - getMean( 'y' ),
		centre.x - getMean( 'x' )
	);
	const arc = Math.min( 1.5 * Math.PI, added.length * 0.25 );
	// So that they're in order left to right, or down the page.
	const direction = Math.sin( outwards ) > Math.cos( outwards ) ? -1 : 1;
	added.forEach( ( { id }, index ) => {
		const angle =
			outwards +
			direction * ( ( index + 0.5 ) / added.length - 0.5 ) * arc;
		const distance = 120 + 8 * added.length * ( index % 2 ? 0.6 : 0.3 );
		places.set( id, {
			x: centre.x + distance * Math.cos( angle ),
			y: centre.y + distance * Math.sin( angle ),
			isAbove: Math.sin( angle ) < 0,
			isNew: true,
		} );
	} );
	const placed = keepPlaces();
	// So that the map as a whole stays put.
	const anchor = nodes.find(
		( { id, isOpen } ) => isOpen && id !== from
	)?.id;
	return arrange(
		placed,
		edges,
		( { id, isPlaced } ) => ( {
			isSettled: ! places.get( id ).isNew && id !== from,
			isFixed: isPlaced || id === anchor,
		} ),
		{ isRough }
	);
};

// The map for what's open, from nothing. It's put together in the order things
// were opened, so that it's much like it was. Words keep the labels of any nodes
// from before.
export const buildMap = ( opened, source, before = [] ) => {
	const labels = new Map( before.map( ( node ) => [ node.id, node ] ) );
	const open = ( count ) => {
		const { nodes, edges } = getContents( {
			opened: opened.slice( 0, count ),
			...source,
		} );
		return {
			nodes: nodes.map( ( node ) =>
				keepLabel( node, labels.get( node.id ) )
			),
			edges,
		};
	};
	if ( ! opened.length ) {
		return { opened, nodes: [], edges: [] };
	}
	let contents = open( 1 );
	let nodes = isStrongs( opened[ 0 ].id )
		? placeNodes( contents, [], opened[ 0 ].id, opened.length > 1 )
		: layoutRing( contents.nodes );
	opened.slice( 1 ).forEach( ( { id }, index ) => {
		const count = index + 2;
		contents = open( count );
		nodes = placeNodes( contents, nodes, id, count < opened.length );
	} );
	return { opened, nodes, edges: contents.edges };
};

/**
 * Change a map to have something else open.
 *
 * @param {Array}  opened What's to be open, as getVerseMap takes it.
 * @param {Object} map    The map before: { opened, nodes, edges }.
 * @param {Object} source How to look up words and verses, as getContents takes.
 * @return {Object} { opened, nodes, edges, from, isRedrawn }, where from is the
 *                  id of the node that was opened or closed, and isRedrawn is
 *                  whether it was all laid out again, as something closed.
 */
export const changeMap = ( opened, map, source ) => {
	const getNew = ( items, others ) =>
		items.filter(
			( { id, limit } ) =>
				! others.some(
					( other ) => other.id === id && other.limit === limit
				)
		);
	const added = getNew( opened, map.opened );
	const from = ( added[ 0 ] || getNew( map.opened, opened )[ 0 ] )?.id;
	if ( from && ! added.length && opened.length ) {
		return {
			...buildMap( opened, source, map.nodes ),
			from,
			isRedrawn: true,
		};
	}
	const isPlain =
		opened.length === 1 &&
		! isStrongs( opened[ 0 ].id ) &&
		! map.nodes.some( ( { isPlaced } ) => isPlaced );
	if (
		isPlain ||
		! map.nodes.length ||
		! opened.length ||
		added.length > 1
	) {
		return { ...buildMap( opened, source ), from };
	}
	const contents = getContents( { opened, ...source } );
	return {
		opened,
		nodes: from ? placeNodes( contents, map.nodes, from ) : map.nodes,
		edges: contents.edges,
		from,
	};
};
