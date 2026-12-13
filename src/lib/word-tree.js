const strongsInt = ( strongsNumber ) =>
	parseInt( strongsNumber.substring( 1 ), 10 );

const byStrongsNumber = ( a, b ) =>
	a[ 0 ].localeCompare( b[ 0 ] ) || strongsInt( a ) - strongsInt( b );

/**
 * @param {Object} families strongsObjectWithFamilies.
 * @return {Object} For each word, the words with it among their roots, as
 *                  the main app shows as its branches.
 */
export const getBranches = ( families ) => {
	const branches = {};
	Object.entries( families ).forEach( ( [ id, { roots = [] } ] ) =>
		roots.forEach( ( root ) =>
			( branches[ root ] = branches[ root ] || [] ).push( id )
		)
	);
	return branches;
};

/**
 * @param {string} strongsNumber
 * @param {Object} families      strongsObjectWithFamilies.
 * @return {string} The word at the head of the word's family.
 */
export const getFamilyOf = ( strongsNumber, families ) =>
	families[ strongsNumber ]?.family || strongsNumber;

/**
 * Build a tree of every word in a family. Each word hangs from its first root
 * in the family, as a compound's prefix is in another: συγγενής, from σύν and
 * γένος, is in the family of γένος.
 *
 * @param {string}  family   The word at the head of the family.
 * @param {Object}  families strongsObjectWithFamilies.
 * @param {Object=} room     { [ strongsNumber ]: columns } for words that need
 *                           room beside them. They come first among their
 *                           siblings, so that nothing is between them and
 *                           that room.
 * @return {Object} { id, room, children }.
 */
export function buildFamilyTree( family, families, room = {} ) {
	const branches = {};
	Object.entries( families ).forEach( ( [ id, data ] ) => {
		// The head can have a root too, where a loop leads back to it.
		if ( data.family !== family || id === family ) {
			return;
		}
		const root = data.roots?.find(
			( number ) => families[ number ]?.family === family
		);
		( branches[ root ] = branches[ root ] || [] ).push( id );
	} );

	const hasRoom = ( id ) => ( room[ id ] ? 0 : 1 );
	const grow = ( id ) => ( {
		id,
		room: room[ id ] || 0,
		children: ( branches[ id ] || [] )
			.sort(
				( a, b ) =>
					hasRoom( a ) - hasRoom( b ) || byStrongsNumber( a, b )
			)
			.map( grow ),
	} );
	return grow( family );
}

/**
 * Lay a tree out upright: the head of the family on the ground, and its
 * branches above, one level per step.
 *
 * Each word gets its own column, between its children's columns, so no two
 * words or their labels overlap. A word given room has as many columns as
 * that, it and the empty ones left of it.
 *
 * @param {Object} tree            The result of buildFamilyTree.
 * @param {Object} gaps
 * @param {number} gaps.levelGap   Distance between levels.
 * @param {number} gaps.siblingGap Distance between neighbouring columns.
 * @return {Array} Flat list of { id, depth, x, y, parent }, the head first and
 *                 each word after its parent.
 */
export function layoutTree( tree, { levelGap, siblingGap } ) {
	const nodes = [];
	let column = 0;

	const place = ( node, depth, parent ) => {
		const placed = {
			id: node.id,
			depth,
			parent,
			y: depth ? -depth * levelGap : 0,
		};
		// Half the children to the left, then the word, then the rest.
		const middle = Math.floor( node.children.length / 2 );
		const placeChild = ( child ) => place( child, depth + 1, node.id );
		node.children.slice( 0, middle ).forEach( placeChild );
		column += Math.max( node.room - 1, 0 );
		placed.x = column++;
		nodes.push( placed );
		node.children.slice( middle ).forEach( placeChild );
	};
	place( tree, 0, null );

	nodes.sort( ( a, b ) => a.depth - b.depth );

	// Put the head at the middle.
	const headColumn = nodes[ 0 ].x;
	nodes.forEach( ( node ) => {
		node.x = ( node.x - headColumn ) * siblingGap;
	} );
	return nodes;
}

/**
 * Lay out every word in the families of a list of words, and those words'
 * roots.
 *
 * The families stand in a row along the ground. A root from a family that
 * isn't shown goes on the level below its word, in the nearest column with no
 * word on that level. Adding a word to the list doesn't move the trees that
 * are there already.
 *
 * @param {Array}  words    Strong's numbers.
 * @param {Object} families strongsObjectWithFamilies.
 * @param {Object} gaps     As given to layoutTree.
 * @return {Object} { nodes, edges }. The nodes are as from layoutTree, with
 *                  isStandIn for a root from a family that isn't shown, whose
 *                  parent is the word it's a root of. The edges join a word to
 *                  each of its roots: { id, root, word }.
 */
export function layoutWords( words, families, gaps ) {
	const { levelGap, siblingGap } = gaps;
	const shownFamilies = new Set(
		words.map( ( word ) => getFamilyOf( word, families ) )
	);
	// The roots of each word that aren't in a family shown.
	const outsideRoots = Object.fromEntries(
		words.map( ( word ) => [
			word,
			[ ...new Set( families[ word ]?.roots ) ].filter(
				( root ) =>
					families[ root ] &&
					! shownFamilies.has( getFamilyOf( root, families ) )
			),
		] )
	);
	// Room for them beside their word, so that their stems cross nothing. It's
	// kept for every root from another family, shown or not, so that adding
	// a root's family doesn't shrink it and move the families after.
	const room = Object.fromEntries(
		words.map( ( word ) => [
			word,
			[ ...new Set( families[ word ]?.roots ) ].filter(
				( root ) =>
					families[ root ] &&
					getFamilyOf( root, families ) !==
						getFamilyOf( word, families )
			).length,
		] )
	);
	const trees = new Map(
		[ ...shownFamilies ].map( ( family ) => [
			family,
			layoutTree( buildFamilyTree( family, families, room ), gaps ),
		] )
	);

	const byId = {};
	const standIns = [];
	const edges = [];
	const addNode = ( node ) => {
		byId[ node.id ] = node;
	};
	const addEdge = ( root, word ) =>
		edges.push( { id: `${ root }-${ word }`, root, word } );

	const plant = ( tree ) => {
		const placed = Object.values( byId );
		if ( placed.length ) {
			const right = Math.max( ...placed.map( ( node ) => node.x ) );
			const left = Math.min( ...tree.map( ( node ) => node.x ) );
			// A column is left empty between trees.
			const shift = right + 2 * siblingGap - left;
			tree.forEach( ( node ) => {
				node.x += shift;
			} );
		}
		tree.forEach( ( node ) => {
			addNode( node );
			if ( node.parent ) {
				addEdge( node.parent, node.id );
			}
		} );
	};

	// In the room left of the word.
	const placeStandIn = ( id, word, index ) => {
		const node = {
			id,
			depth: word.depth + 1,
			parent: word.id,
			x: word.x - index * siblingGap,
			y: word.y + levelGap,
			isStandIn: true,
		};
		addNode( node );
		standIns.push( node );
	};

	words.forEach( ( id ) => {
		const tree = trees.get( getFamilyOf( id, families ) );
		if ( ! byId[ id ] ) {
			plant( tree );
		}
		const word = byId[ id ];
		outsideRoots[ id ].forEach( ( root, index ) => {
			// A root of an earlier word is there already.
			if ( ! byId[ root ] ) {
				placeStandIn( root, word, index );
			}
		} );
		new Set( families[ id ]?.roots ).forEach( ( root ) => {
			if ( families[ root ] && root !== id && root !== word.parent ) {
				addEdge( root, id );
			}
		} );
	} );

	return { nodes: [ ...trees.values() ].flat().concat( standIns ), edges };
}
