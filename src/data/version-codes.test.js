import { test } from 'node:test';
import assert from 'node:assert/strict';
import bible from './bible.js';

test( 'every version has a unique three letter code', () => {
	const seen = {};
	Object.entries( bible.Data.supportedVersions ).forEach(
		( [ version, { code } ] ) => {
			assert.match( code ?? '', /^[A-Z]{3}$/, `${ version } code` );
			assert.ok(
				! seen[ code ],
				`${ version } and ${ seen[ code ] } share ${ code }`
			);
			seen[ code ] = version;
		}
	);
} );
