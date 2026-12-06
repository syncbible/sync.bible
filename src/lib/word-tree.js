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
 * Place a tree on concentric rings: the start in the middle, each level one
 * ring further out, and every leaf given its own slice of the circle.
 *
 * @param {Object} tree       The result of buildWordTree.
 * @param {number} ringRadius Distance between rings.
 * @return {Array} Flat list of { id, relation, depth, angle, x, y, parent }.
 */
export function layoutRadial( tree, ringRadius ) {
	const nodes = [];
	let leaves = 0;

	// First pass: give leaves consecutive slots, parents the middle of theirs.
	const place = ( node, depth, parent ) => {
		const placed = { id: node.id, relation: node.relation, depth, parent };
		nodes.push( placed );
		if ( ! node.children.length ) {
			placed.slot = leaves++;
		} else {
			const slots = node.children.map(
				( child ) => place( child, depth + 1, node.id ).slot
			);
			placed.slot = ( slots[ 0 ] + slots[ slots.length - 1 ] ) / 2;
		}
		return placed;
	};
	place( tree, 0, null );

	nodes.forEach( ( node ) => {
		node.angle = ( node.slot / leaves ) * 2 * Math.PI;
		const radius = node.depth * ringRadius;
		node.x = node.depth ? radius * Math.cos( node.angle ) : 0;
		node.y = node.depth ? radius * Math.sin( node.angle ) : 0;
		delete node.slot;
	} );

	return nodes;
}
