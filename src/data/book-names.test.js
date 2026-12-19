import { test } from 'node:test';
import assert from 'node:assert/strict';
import bible from './bible.js';

// Genesis, then John, in the same script as the text.
const expected = {
	UrduGeo: [ 'پَیدایش', 'یوحنا' ],
	urdgvu2019eb: [ 'پَیدایش', 'یوحنا' ],
	UrduGeoRoman: [ 'Paidāish', 'Yūhannā' ],
	urdgvr2019eb: [ 'Paidāish', 'Yūhannā' ],
	UrduGeoDeva: [ 'पैदाइश', 'यूहन्ना' ],
	urdgvh2019eb: [ 'पैदाइश', 'यूहन्ना' ],
	urdirv2019eb: [ 'पैदाइश', 'यूहन्ना' ],
	NorthernAzeri: [ 'Yaradılış', 'Yəhya' ],
	azb2008eb: [ 'Yaradılış', 'Yəhya' ],
	Azeri: [ 'یارادیلیش', 'یوحنّا' ],
	ron1924eb: [ 'Ӂенеза', 'Иоан' ],
	RomCor: [ 'Geneza', 'Ioan' ],
};

test( 'book names are in the same script as the text', () => {
	for ( const [ version, names ] of Object.entries( expected ) ) {
		assert.deepEqual(
			[ 'Genesis', 'John' ].map( ( book ) =>
				bible.getTranslatedBookName( book, version )
			),
			names,
			version
		);
	}
} );

test( 'each list of book names a Bible asks for has every book', () => {
	for ( const [ version, { bookNames } ] of Object.entries(
		bible.Data.supportedVersions
	) ) {
		if ( ! bookNames ) {
			continue;
		}
		const names = bible.Data.bookNamesByLanguage[ bookNames ];
		assert.equal( names?.length, 66, version );
		assert.ok( names.every( Boolean ), version );
	}
} );
