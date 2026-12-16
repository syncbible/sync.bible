import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// Verses that were once missing, cut short or at the wrong number, with the
// start and end of what they should say.
const expected = {
	SweFolk1998: [
		[ 'Genesis', 2, 23, 'Mannen sade:', 'hon tagits."' ],
		[ 'Job', 5, 2, 'Dåren dödas', 'av sin förbittring.' ],
		[ 'Psalms', 23, 1, 'En psalm av David.', 'mig skall intet fattas.' ],
	],
	VietNVB: [
		[ 'Genesis', 3, 20, 'A-đam đặt tên vợ là Ê-va', 'cả loài người.' ],
		[ 'Psalms', 23, 1, 'CHÚA là Đấng chăn giữ tôi', 'thiếu thốn gì.' ],
		[ 'Lamentations', 1, 1, 'Ôi, nàng ngồi cô đơn', '' ],
	],
	// This translation isn't finished, so verses it doesn't have are empty.
	GerOffBiSt: [
		[ 'Genesis', 10, 22, '[Die] Söhne Sems', 'und Lud und Aram.' ],
	],
	// Without Luke 17:36, like many editions.
	SBLGNT: [ [ 'Luke', 17, 37, 'καὶ ἀποκριθέντες λέγουσιν', '⸃.' ] ],
	// Without some chapters, which the rest used to move up to fill.
	littpv2022eb: [
		[ 'Genesis', 17, 1, 'Ir kai Abramas buvo', 'būk nepriekaištingas.' ],
	],
	LXX: [ [ 'Judges', 1, 1, 'καὶ ἐγένετο μετὰ τὴν τελευτὴν Ἰησοῦ', '' ] ],
	JapBungo: [ [ 'Genesis', 1, 1, '元始', 'たまへり' ] ],
	Tyndale: [
		[ 'Jonah', 1, 1, 'The worde of the lorde', 'Amithai sayenge:' ],
	],
	// The psalm's own title, which its module marks as a heading.
	spapddpt2022eb: [
		[ 'Psalms', 3, 1, 'Salmo de David cuando huía', 'contra mí.' ],
	],
};

for ( const [ version, verses ] of Object.entries( expected ) ) {
	const file = new URL(
		`../public/bibles/${ version }.json`,
		import.meta.url
	);
	// The Bibles aren't checked out on GitHub, where these tests are skipped.
	const skip = ! existsSync( file ) && `${ version }.json is not checked out`;

	test(
		`${ version } has whole verses at the right numbers`,
		{ skip },
		() => {
			const { books } = JSON.parse( readFileSync( file, 'utf8' ) );
			for ( const [ book, chapter, verse, start, end ] of verses ) {
				const text = (
					books[ book ]?.[ chapter - 1 ]?.[ verse - 1 ] ?? []
				)
					.map( ( [ word ] ) => word )
					.join( ' ' );
				assert.ok(
					text && text.startsWith( start ) && text.endsWith( end ),
					`${ book } ${ chapter }:${ verse } is "${ text }"`
				);
			}
		}
	);
}
