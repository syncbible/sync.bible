const strongsInt = ( strongsNumber ) =>
	parseInt( strongsNumber.substring( 1 ), 10 );

const byStrongsNumber = ( a, b ) =>
	a[ 0 ].localeCompare( b[ 0 ] ) || strongsInt( a ) - strongsInt( b );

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
 * @param {string} family   The word at the head of the family.
 * @param {Object} families strongsObjectWithFamilies.
 * @return {Object} { id, children }.
 */
export function buildFamilyTree( family, families ) {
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

	const grow = ( id ) => ( {
		id,
		children: ( branches[ id ] || [] ).sort( byStrongsNumber ).map( grow ),
	} );
	return grow( family );
}

/**
 * Lay a tree out upright: the head of the family on the ground, and its
 * branches above, one level per step.
 *
 * Each word gets its own column, between its children's columns, so no two
 * words or their labels overlap.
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
 * Find places for a word's roots other than the one it hangs from. Those in
 * its family are in the tree already. The rest go on the level below the word,
 * in the nearest columns with no word on that level.
 *
 * @param {string} id              The word.
 * @param {Object} families        strongsObjectWithFamilies.
 * @param {Array}  nodes           The result of layoutTree for its family.
 * @param {Object} gaps            As given to layoutTree.
 * @param {number} gaps.levelGap
 * @param {number} gaps.siblingGap
 * @return {Array} A list of { id, x, y, isInTree }.
 */
export function placeOtherRoots(
	id,
	families,
	nodes,
	{ levelGap, siblingGap }
) {
	const byId = Object.fromEntries(
		nodes.map( ( node ) => [ node.id, node ] )
	);
	const word = byId[ id ];
	const y = word.y + levelGap;
	const taken = new Set(
		nodes.filter( ( node ) => node.y === y ).map( ( node ) => node.x )
	);

	const nearestX = () => {
		for ( let steps = 0; ; steps++ ) {
			const x = [ steps, -steps ]
				.map( ( step ) => word.x + step * siblingGap )
				.find( ( place ) => ! taken.has( place ) );
			if ( x !== undefined ) {
				taken.add( x );
				return x;
			}
		}
	};

	return [ ...new Set( families[ id ]?.roots ) ]
		.filter(
			( root ) => families[ root ] && root !== id && root !== word.parent
		)
		.map( ( root ) =>
			byId[ root ]
				? {
						id: root,
						x: byId[ root ].x,
						y: byId[ root ].y,
						isInTree: true,
				  }
				: { id: root, x: nearestX(), y, isInTree: false }
		);
}
