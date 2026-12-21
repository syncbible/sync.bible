// A Venn diagram of the open words as a grid, so the names of the verses can
// be read: each word is a band of columns or of rows, and each way the words
// meet that has verses is a cell where its bands cross, listing them.

const toUnique = ( positions ) =>
	[ ...new Set( positions ) ].sort( ( a, b ) => a - b );

/**
 * Each open word's set of verses: the verses it's in.
 *
 * @param {Array} words The open words' Strong's numbers.
 * @param {Array} lines From the open words to their verses, as getWordLines
 *                      gives them: { strongs, position }.
 * @return {Array} { id, positions } for each word, in the same order.
 */
export const getVennSets = ( words, lines ) =>
	words.map( ( strongs ) => ( {
		id: strongs,
		positions: toUnique(
			lines
				.filter( ( line ) => line.strongs === strongs )
				.map( ( line ) => line.position )
		),
	} ) );

/**
 * The areas of the diagram that have verses in them.
 *
 * @param {Array} sets { positions } for each.
 * @return {Array} { sets, positions } for each area, where sets are the indexes
 *                 of the sets its verses are in, and only those.
 */
export function getRegions( sets ) {
	const inSets = new Map();
	sets.forEach( ( { positions }, index ) =>
		positions.forEach( ( position ) => {
			if ( ! inSets.has( position ) ) {
				inSets.set( position, [] );
			}
			inSets.get( position ).push( index );
		} )
	);
	const regions = new Map();
	[ ...inSets.keys() ]
		.sort( ( a, b ) => a - b )
		.forEach( ( position ) => {
			const key = inSets.get( position ).join( ',' );
			if ( ! regions.has( key ) ) {
				regions.set( key, {
					sets: inSets.get( position ),
					positions: [],
				} );
			}
			regions.get( key ).positions.push( position );
		} );
	const compare = ( a, b ) => {
		for ( let index = 0; index < Math.min( a.length, b.length ); index++ ) {
			if ( a[ index ] !== b[ index ] ) {
				return a[ index ] - b[ index ];
			}
		}
		return a.length - b.length;
	};
	return [ ...regions.values() ].sort( ( a, b ) =>
		compare( a.sets, b.sets )
	);
}

/**
 * Every way some words can meet, in an order where each changes from the one
 * before by one word, so each word's ways are together: all of the first
 * word's, the second's in no more than two runs, and so on.
 *
 * @param {Array} words Indexes of the words.
 * @return {Array} Lists of indexes.
 */
const getOrder = ( words ) =>
	Array.from( { length: 2 ** words.length }, ( item, index ) => {
		const code = index ^ ( index >> 1 );
		return words.filter(
			( word, place ) => code & ( 1 << ( words.length - 1 - place ) )
		);
	} );

// The runs of places next to each other where a word is.
const getRuns = ( ways, word ) => {
	const runs = [];
	ways.forEach( ( way, index ) => {
		if ( ! way.includes( word ) ) {
			return;
		}
		const last = runs[ runs.length - 1 ];
		if ( last && last[ 1 ] === index ) {
			last[ 1 ] = index + 1;
		} else {
			runs.push( [ index, index + 1 ] );
		}
	} );
	return runs;
};

/**
 * Where everything goes in the grid. The first, third and other odd words are
 * across, as bands of columns, and the others down, as bands of rows. Up to
 * two words each way, each word is one band; past that, a word can be more
 * than one.
 *
 * @param {Array} sets { positions } for each word.
 * @return {Object} { columns, rows, cells, bands }: the words each column and
 *                  row is for; a cell for each way the words meet that has
 *                  verses, { column, row, sets, positions }; and the bands
 *                  that make up each word, { set, columns, rows }, from the
 *                  first to after the last.
 */
export function getVennGrid( sets ) {
	const regions = getRegions( sets );
	const across = sets
		.map( ( set, index ) => index )
		.filter( ( index ) => index % 2 === 0 );
	const down = sets
		.map( ( set, index ) => index )
		.filter( ( index ) => index % 2 === 1 );
	const key = ( words ) => words.join( ',' );
	// Only the ways that have verses.
	const getWays = ( words ) => {
		const used = new Set(
			regions.map( ( region ) =>
				key(
					region.sets.filter( ( index ) => words.includes( index ) )
				)
			)
		);
		return getOrder( words ).filter( ( way ) => used.has( key( way ) ) );
	};
	const columns = getWays( across );
	const rows = getWays( down );
	const columnOf = new Map(
		columns.map( ( way, index ) => [ key( way ), index ] )
	);
	const rowOf = new Map(
		rows.map( ( way, index ) => [ key( way ), index ] )
	);
	const cells = regions.map( ( region ) => ( {
		column: columnOf.get(
			key( region.sets.filter( ( index ) => across.includes( index ) ) )
		),
		row: rowOf.get(
			key( region.sets.filter( ( index ) => down.includes( index ) ) )
		),
		sets: region.sets,
		positions: region.positions,
	} ) );
	const bands = sets.flatMap( ( set, index ) =>
		across.includes( index )
			? getRuns( columns, index ).map( ( run ) => ( {
					set: index,
					columns: run,
					rows: [ 0, rows.length ],
			  } ) )
			: getRuns( rows, index ).map( ( run ) => ( {
					set: index,
					columns: [ 0, columns.length ],
					rows: run,
			  } ) )
	);
	return { columns, rows, cells, bands };
}
