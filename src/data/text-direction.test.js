import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import bible from './bible.js';

const BIBLES = new URL( '../../public/bibles/', import.meta.url );
const RTL_LETTERS =
	/[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}]/gu;

const getDirection = ( version, book ) =>
	bible.isRtlVersion( version, book ) ? 'rtl' : 'ltr';

test( 'the direction follows the script, not just the language', () => {
	const expected = {
		JapKougo: 'ltr',
		// The same language in three scripts.
		UrduGeo: 'rtl',
		UrduGeoDeva: 'ltr',
		UrduGeoRoman: 'ltr',
		Azeri: 'rtl',
		azb2008eb: 'ltr',
		sandev2018eb: 'ltr',
		sanurd2018eb: 'rtl',
		div2019eb: 'rtl',
	};
	for ( const [ version, direction ] of Object.entries( expected ) ) {
		assert.equal( getDirection( version, 'John' ), direction, version );
	}
} );

// The start of a Bible is enough to tell its script, and much quicker to read.
const readStart = ( file ) => {
	const buffer = Buffer.alloc( 50000 );
	const descriptor = openSync( file );
	const length = readSync( descriptor, buffer );
	closeSync( descriptor );
	return buffer.toString( 'utf8', 0, length );
};

// The Bibles aren't checked out on GitHub, where this test is skipped.
const skip = ! existsSync( BIBLES ) && 'the Bibles are not checked out';

test( "every Bible's direction matches its text", { skip }, () => {
	const wrong = [];
	for ( const version of Object.keys( bible.Data.supportedVersions ) ) {
		const file = new URL( `${ version }.json`, BIBLES );
		if ( ! existsSync( file ) ) {
			continue;
		}
		const start = readStart( file );
		const books = start.slice( start.indexOf( '"books"' ) );
		const book = books.match( /"books":\s*\{\s*"([^"]+)"/ )?.[ 1 ];
		// The first string in each word is its text. The rest are tags.
		const text = [ ...books.matchAll( /\["([^"]+)"/g ) ]
			.map( ( match ) => match[ 1 ] )
			.join( '' );
		const letters = text.match( /\p{L}/gu )?.length ?? 0;
		const rtlLetters = text.match( RTL_LETTERS )?.length ?? 0;
		const direction = rtlLetters > letters / 2 ? 'rtl' : 'ltr';
		if ( letters && direction !== getDirection( version, book ) ) {
			wrong.push( `${ version } should be ${ direction }` );
		}
	}
	assert.deepEqual( wrong, [] );
} );
