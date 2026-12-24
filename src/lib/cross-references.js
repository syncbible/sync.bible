import bible from '../data/bible.js';
import referenceArray from '../data/reference-array.js';

export const getCrossReferencesArray = ( data, referencePosition ) => {
	if (
		! data.crossReferences ||
		! data.crossReferences[ referencePosition ]
	) {
		return [];
	}

	return data.crossReferences[ referencePosition ];
};

function getReverseCrossRefs( data, referencePosition ) {
	if ( ! data.crossReferences ) {
		return [];
	}

	const reverseCrossRefs = Object.keys( data.crossReferences ).filter(
		( crossReference ) => {
			return (
				data.crossReferences[ crossReference ].indexOf(
					referencePosition
				) > -1
			);
		}
	);
	return reverseCrossRefs.map( ( crossRef ) => parseInt( crossRef ) );
}

// Where each verse is in the list, as looking through it for each takes long.
let positions;

export function getReferencePosition( reference ) {
	positions =
		positions ||
		new Map( referenceArray.map( ( item, index ) => [ item, index ] ) );
	const { book, chapter, verse } = reference;
	const bookID = bible.getBookId( book ) - 1;
	const shortBookCode =
		bible.Data.books[ bookID ][ bible.Data.books[ bookID ].length - 1 ];
	return positions.get( shortBookCode + '.' + chapter + '.' + verse ) ?? -1;
}

export const getCrossReferences = ( data, reference ) => {
	if ( ! reference ) {
		return [];
	}
	const referencePosition = getReferencePosition( reference );
	if ( referencePosition < 0 ) {
		return [];
	}
	const crossReferenceArray = getCrossReferencesArray(
		data,
		referencePosition
	);
	const reverseCrossRefs = getReverseCrossRefs( data, referencePosition );

	// Combine both sets of cross refs and remove duplicates.
	const combinedCrossRefs = crossReferenceArray.concat( reverseCrossRefs );
	// The data has -1 for a verse that isn't in the list of verses.
	const uniqueCrossRefs = [ ...new Set( combinedCrossRefs ) ].filter(
		( crossRef ) => crossRef !== -1
	);

	return uniqueCrossRefs.map( ( referencePosition ) => {
		let firstReferencePosition = referencePosition;
		if ( referencePosition.split ) {
			firstReferencePosition = referencePosition.split( '-' )[ 0 ];
		}
		const crossReferenceArray =
			referenceArray[ firstReferencePosition ].split( '.' );
		const bookId = bible.getBookId( crossReferenceArray[ 0 ] );
		return {
			reference:
				bible.Data.books[ bookId - 1 ][ 0 ] +
				'.' +
				crossReferenceArray[ 1 ] +
				'.' +
				crossReferenceArray[ 2 ],
		};
	} );
};
