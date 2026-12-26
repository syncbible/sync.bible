// Finds groups of words that are mostly linked to each other, with the Louvain
// method: each word joins the neighbouring group it's most strongly linked to,
// allowing for how linked that group is to everything. Then the groups do the
// same, until none would move.

// Move each item to its best group. Links are { a, b, strength }, and can be
// from an item to itself. Returns each item's group, named by one of its items.
const moveAll = ( ids, links ) => {
	const groupOf = new Map( ids.map( ( id ) => [ id, id ] ) );
	const neighbours = new Map( ids.map( ( id ) => [ id, [] ] ) );
	const totals = new Map( ids.map( ( id ) => [ id, 0 ] ) );
	let sum = 0;
	links.forEach( ( { a, b, strength } ) => {
		totals.set( a, totals.get( a ) + strength );
		totals.set( b, totals.get( b ) + strength );
		sum += 2 * strength;
		if ( a !== b ) {
			neighbours.get( a ).push( { id: b, strength } );
			neighbours.get( b ).push( { id: a, strength } );
		}
	} );
	const groupTotals = new Map( totals );
	let isMoving = true;
	while ( isMoving ) {
		isMoving = false;
		for ( const id of ids ) {
			const total = totals.get( id );
			const from = groupOf.get( id );
			groupTotals.set( from, groupTotals.get( from ) - total );
			const toGroups = new Map( [ [ from, 0 ] ] );
			neighbours.get( id ).forEach( ( { id: other, strength } ) => {
				const group = groupOf.get( other );
				toGroups.set( group, ( toGroups.get( group ) || 0 ) + strength );
			} );
			const getGain = ( group ) =>
				toGroups.get( group ) -
				( groupTotals.get( group ) * total ) / sum;
			let best = from;
			toGroups.forEach( ( _, group ) => {
				// Only if it's really better, so that it always ends.
				if ( getGain( group ) > getGain( best ) + 1e-9 * sum ) {
					best = group;
				}
			} );
			groupTotals.set( best, groupTotals.get( best ) + total );
			if ( best !== from ) {
				groupOf.set( id, best );
				isMoving = true;
			}
		}
	}
	return groupOf;
};

/**
 * @param {string[]} ids   The words.
 * @param {Array}    links { a, b, strength } between them.
 * @return {Array} The words in each group, the largest group first.
 */
export function getGroups( ids, links ) {
	let groupOf = new Map( ids.map( ( id ) => [ id, id ] ) );
	let items = ids;
	let itemLinks = links;
	for ( ;; ) {
		const moved = moveAll( items, itemLinks );
		const left = [ ...new Set( moved.values() ) ];
		groupOf = new Map(
			ids.map( ( id ) => [ id, moved.get( groupOf.get( id ) ) ] )
		);
		if ( left.length === items.length ) {
			break;
		}
		items = left;
		itemLinks = itemLinks.map( ( { a, b, strength } ) => ( {
			a: moved.get( a ),
			b: moved.get( b ),
			strength,
		} ) );
	}
	const groups = new Map();
	ids.forEach( ( id ) => {
		const group = groupOf.get( id );
		if ( ! groups.has( group ) ) {
			groups.set( group, [] );
		}
		groups.get( group ).push( id );
	} );
	return [ ...groups.values() ].sort( ( a, b ) => b.length - a.length );
}
