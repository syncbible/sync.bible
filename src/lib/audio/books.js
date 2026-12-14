import bible from '../../data/bible.js';

// USFM book codes (in the same order as bible.Data.books).
export const USFM_CODES = [
	'GEN',
	'EXO',
	'LEV',
	'NUM',
	'DEU',
	'JOS',
	'JDG',
	'RUT',
	'1SA',
	'2SA',
	'1KI',
	'2KI',
	'1CH',
	'2CH',
	'EZR',
	'NEH',
	'EST',
	'JOB',
	'PSA',
	'PRO',
	'ECC',
	'SNG',
	'ISA',
	'JER',
	'LAM',
	'EZK',
	'DAN',
	'HOS',
	'JOL',
	'AMO',
	'OBA',
	'JON',
	'MIC',
	'NAM',
	'HAB',
	'ZEP',
	'HAG',
	'ZEC',
	'MAL',
	'MAT',
	'MRK',
	'LUK',
	'JHN',
	'ACT',
	'ROM',
	'1CO',
	'2CO',
	'GAL',
	'EPH',
	'PHP',
	'COL',
	'1TH',
	'2TH',
	'1TI',
	'2TI',
	'TIT',
	'PHM',
	'HEB',
	'JAS',
	'1PE',
	'2PE',
	'1JN',
	'2JN',
	'3JN',
	'JUD',
	'REV',
];

/**
 * A USFM code with its first letter in capitals and the rest in lower case,
 * e.g. "GEN" -> "Gen", "1SA" -> "1Sa" (the number is left as it is).
 */
export function titleCaseCode( code ) {
	return code
		.toLowerCase()
		.replace( /[a-z]/, ( letter ) => letter.toUpperCase() );
}

// openbible.com file names use title-cased USFM codes, except for Titus.
export const OPENBIBLE_CODES = USFM_CODES.map( ( code ) =>
	code === 'TIT' ? 'Tts' : titleCaseCode( code )
);

/** Zero based index of a book name as used in references, e.g. "I Samuel" */
export function getBookIndex( book ) {
	return bible.Data.books.findIndex( ( names ) => names[ 0 ] === book );
}

export function getNumberOfChapters( book ) {
	const bookIndex = getBookIndex( book );
	return bookIndex > -1 ? bible.Data.verses[ bookIndex ].length : 0;
}

export function isOldTestament( book ) {
	return bible.Data.otBooks.indexOf( book ) > -1;
}
