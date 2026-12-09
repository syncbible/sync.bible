import { test } from 'node:test';
import assert from 'node:assert/strict';
import bible from './bible.js';

// Codes are the version's usual abbreviation where it has one, otherwise a
// short code made up for it: two or three capitals, digits allowed after the
// first letter (e.g. B21, T4T).
test( 'every version has a short code', () => {
	Object.entries( bible.Data.supportedVersions ).forEach(
		( [ version, { code } ] ) => {
			assert.match( code ?? '', /^[A-Z][A-Z0-9]{1,2}$/, version );
		}
	);
} );

// Two copies of the same translation (e.g. from CrossWire and eBible) may
// share a code. Every other code must be unique, across all languages.
const sameTranslation = [
	[ 'KJV', 'engKJV2006eb' ],
	[ 'ASV', 'engASV1901eb' ],
	[ 'WEB', 'engweb2025eb' ],
	[ 'DARBY', 'engDBY1884eb' ],
	[ 'BBE', 'engBBE1964eb' ],
	[ 'BSB', 'engbsb2020eb' ],
	[ 'EMTV', 'engemtveb' ],
	[ 'Geneva1599', 'enggnv1599eb' ],
	[ 'GW', 'enggw2020eb' ],
	[ 'JPS', 'engjps1917eb' ],
	[ 'NET', 'engNET2016eb' ],
	[ 'Noyes', 'engnoy1869eb' ],
	[ 'OEB', 'engoebuseb' ],
	[ 'OEBcth', 'engoebcweb' ],
	[ 'Tyndale', 'engtnteb' ],
	[ 'Webster', 'engwebster1833eb' ],
	[ 'WMB', 'engwmb2025eb' ],
	[ 'Wycliffe', 'engwyc2017eb' ],
	[ 'YLT', 'engylt1898eb' ],
	[ 'NMV', 'FarHezareNoh' ],
	[ 'FreLXX', 'FreLXXGiguet' ],
];

test( 'codes are unique, apart from copies of the same translation', () => {
	const copies = new Set( sameTranslation.map( ( pair ) => pair[ 1 ] ) );
	const seen = {};
	Object.entries( bible.Data.supportedVersions ).forEach(
		( [ version, { code } ] ) => {
			if ( copies.has( version ) ) {
				return;
			}
			assert.ok(
				! seen[ code ],
				`${ version } and ${ seen[ code ] } share ${ code }`
			);
			seen[ code ] = version;
		}
	);
	sameTranslation.forEach( ( [ a, b ] ) =>
		assert.equal(
			bible.Data.supportedVersions[ a ].code,
			bible.Data.supportedVersions[ b ].code,
			`${ a } / ${ b }`
		)
	);
} );
