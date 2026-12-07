const strongsInt = ( strongsNumber ) =>
	parseInt( strongsNumber.substring( 1 ), 10 );

const byStrongsNumber = ( a, b ) =>
	a[ 0 ].localeCompare( b[ 0 ] ) || strongsInt( a ) - strongsInt( b );

/**
 * Turn the roots listed on each word into the reverse lookup: for each word,
 * the words that name it as a root.
 *
 * @param {Object} families strongsObjectWithFamilies.
 * @return {Object} { [ strongsNumber ]: [ branch, ... ] }, sorted by number.
 */
export function buildBranchIndex( families ) {
	const index = {};
	Object.entries( families ).forEach( ( [ strongsNumber, data ] ) => {
		( data.roots || [] ).forEach( ( root ) => {
			( index[ root ] = index[ root ] || [] ).push( strongsNumber );
		} );
	} );
	Object.values( index ).forEach( ( list ) => list.sort( byStrongsNumber ) );
	return index;
}

/**
 * Build a tree of roots and branches out from one word, breadth first, so
 * each word appears once, at the shallowest depth it can be reached.
 *
 * @param {string} start    Strong's number to start from.
 * @param {number} depth    How many steps out to follow.
 * @param {Object} families strongsObjectWithFamilies.
 * @param {Object} branches The result of buildBranchIndex( families ).
 * @return {Object} { id, relation: 'start'|'root'|'branch', children }.
 */
export function buildWordTree( start, depth, families, branches ) {
	const tree = { id: start, relation: 'start', children: [] };
	const seen = new Set( [ start ] );
	let level = [ tree ];

	for ( let step = 0; step < depth && level.length; step++ ) {
		const next = [];
		level.forEach( ( node ) => {
			const roots = [ ...( families[ node.id ]?.roots || [] ) ].sort(
				byStrongsNumber
			);
			const neighbours = [
				...roots.map( ( id ) => [ id, 'root' ] ),
				...( branches[ node.id ] || [] ).map( ( id ) => [
					id,
					'branch',
				] ),
			];
			neighbours.forEach( ( [ id, relation ] ) => {
				if ( seen.has( id ) ) {
					return;
				}
				seen.add( id );
				const child = { id, relation, children: [] };
				node.children.push( child );
				next.push( child );
			} );
		} );
		level = next;
	}

	return tree;
}

/**
 * Lay a tree out upright: the starting word on the ground, every root one
 * level below the word it hangs from and every branch one level above it.
 * Following roots always goes down and following branches always goes up,
 * so a root's other branches come back up beside the words they branch from.
 *
 * Each word gets its own column, between its children's columns, so no two
 * words or their labels overlap however the levels zigzag.
 *
 * @param {Object} tree                  The result of buildWordTree.
 * @param {Object} gaps
 * @param {number} gaps.levelGap   Distance between levels.
 * @param {number} gaps.siblingGap Distance between neighbouring columns.
 * @param {number=} gaps.startLabelWidth Room to leave right of the starting
 *                                       word for its label.
 * @return {Array} Flat list of { id, relation, depth, side, x, y, parent },
 *                 where side is 'up' for a branch, 'down' for a root and
 *                 null for the start.
 */
export function layoutTree(
	tree,
	{ levelGap, siblingGap, startLabelWidth = 0 }
) {
	const nodes = [];
	const labelColumns = Math.ceil( startLabelWidth / siblingGap );
	let column = 0;
	let startColumn = null;

	const place = ( node, depth, level, parent ) => {
		const side = { branch: 'up', root: 'down' }[ node.relation ] || null;
		const placed = {
			id: node.id,
			relation: node.relation,
			depth,
			side,
			parent,
			y: level * levelGap,
		};
		// Half the children to the left, then the word, then the rest.
		const middle = Math.floor( node.children.length / 2 );
		const placeChild = ( child ) =>
			place(
				child,
				depth + 1,
				level + ( child.relation === 'root' ? 1 : -1 ),
				node.id
			);
		node.children.slice( 0, middle ).forEach( placeChild );
		// A word back on the ground right of the start moves past its label.
		if ( level === 0 && depth > 0 && startColumn !== null ) {
			column = Math.max( column, startColumn + labelColumns + 1 );
		}
		placed.x = column++;
		nodes.push( placed );
		if ( depth === 0 ) {
			startColumn = placed.x;
		}
		node.children.slice( middle ).forEach( placeChild );
	};
	place( tree, 0, 0, null );

	// Put the starting word at the middle.
	nodes.forEach( ( node ) => {
		node.x = ( node.x - startColumn ) * siblingGap;
	} );

	// The starting word first, as before.
	return nodes.sort( ( a, b ) => a.depth - b.depth );
}
