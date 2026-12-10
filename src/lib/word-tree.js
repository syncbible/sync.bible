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
