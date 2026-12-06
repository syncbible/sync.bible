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
 * Lay a tree out upright: the starting word on the ground, its branches (and
 * everything reached through them) growing up, and its roots (and everything
 * reached through them) growing down. Each half is a tidy tree with every
 * outermost word given its own column and each word centred over its
 * children.
 *
 * @param {Object} tree                  The result of buildWordTree.
 * @param {Object} gaps
 * @param {number} gaps.levelGap   Distance between levels.
 * @param {number} gaps.siblingGap Distance between neighbouring columns.
 * @return {Array} Flat list of { id, relation, depth, side, x, y, parent },
 *                 where side is 'up', 'down' or null for the start.
 */
export function layoutTree( tree, { levelGap, siblingGap } ) {
	const nodes = [
		{
			id: tree.id,
			relation: tree.relation,
			depth: 0,
			side: null,
			parent: null,
			x: 0,
			y: 0,
		},
	];

	const layoutHalf = ( children, side ) => {
		const half = [];
		let columns = 0;
		const place = ( node, depth, parent ) => {
			const placed = {
				id: node.id,
				relation: node.relation,
				depth,
				side,
				parent,
				y: ( side === 'up' ? -1 : 1 ) * depth * levelGap,
			};
			half.push( placed );
			if ( ! node.children.length ) {
				placed.x = columns++;
			} else {
				const xs = node.children.map(
					( child ) => place( child, depth + 1, node.id ).x
				);
				placed.x = ( xs[ 0 ] + xs[ xs.length - 1 ] ) / 2;
			}
			return placed;
		};
		children.forEach( ( child ) => place( child, 1, tree.id ) );

		// Centre the half under the starting word.
		const middle = ( columns - 1 ) / 2;
		half.forEach( ( node ) => {
			node.x = ( node.x - middle ) * siblingGap;
		} );
		nodes.push( ...half );
	};

	layoutHalf(
		tree.children.filter( ( child ) => child.relation === 'branch' ),
		'up'
	);
	layoutHalf(
		tree.children.filter( ( child ) => child.relation === 'root' ),
		'down'
	);

	return nodes;
}
