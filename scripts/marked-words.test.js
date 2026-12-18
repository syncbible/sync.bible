import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// Words that an older converter left out, because their modules mark them up:
// divine names in <seg>, emphasis and loan words in <hi>, foreign words in
// <foreign>, and words the translators added in <transChange>.
const expected = {
	ABPGRK: [
		[ 'Lamentations', 1, 1, 'ΑΛΕΦ' ],
	],
	Bela: [
		[ 'Psalms', 3, 3, 'Сэла' ],
	],
	DARBY: [
		[ 'Leviticus', 18, 26, 'ye' ],
		[ 'I Corinthians', 3, 23, 'ye' ],
	],
	Godbey: [
		[ 'Matthew', 27, 46, 'Eli, Eli, lama sabachthani?' ],
	],
	IriODomhnuill: [
		[ 'Luke', 1, 2, 'íad' ],
	],
	JapKougo: [
		[ 'Psalms', 3, 2, '[セラ' ],
		[ 'Psalms', 67, 1, '[セラ' ],
	],
	Ndebele: [
		[ 'Jeremiah', 32, 9, 'eng' ],
	],
	Norsk: [
		[ 'Genesis', 4, 25, 'sa hun' ],
	],
	NorthernAzeri: [
		[ 'Song of Solomon', 1, 1, 'Qız:' ],
	],
	SomKQA: [
		[ 'Song of Solomon', 1, 2, 'Gacalisada Hadlaysaa' ],
	],
	SpaRV1909: [
		[ 'Genesis', 1, 9, 'están' ],
		[ 'Nehemiah', 8, 3, 'atentos' ],
		[ 'Psalms', 4, 1, 'estando' ],
	],
	Tausug: [
		[ 'Mark', 5, 41, '“Talita kumi.”' ],
	],
	Worsley: [
		[ 'Matthew', 1, 1, 'Jesus Christ' ],
		[ 'II Corinthians', 1, 1, 'Paul' ],
	],
	acf1999eb: [
		[ 'Matthew', 27, 46, '“Eloi, Eloi, lama sabachthani?' ],
	],
	amx2015eb: [
		[ 'Mark', 1, 4, 'baptise' ],
	],
	apppbt2019eb: [
		[ 'Jonah', 1, 1, 'SUBU' ],
		[ 'Jonah', 2, 1, 'SUBU' ],
		[ 'Jonah', 2, 2, '“SUBU' ],
	],
	bcw2005eb: [
		[ 'Matthew', 27, 46, '«Eli, Eli, lama sabakətani?» kə' ],
	],
	beu2016eb: [
		[ 'Mark', 5, 41, '“Talita kum!”' ],
	],
	bgs2004eb: [
		[ 'Matthew', 27, 46, '“Eli, Eli, lama sabaktani?' ],
	],
	bkx2004eb: [
		[ 'Mark', 5, 9, 'Legion' ],
	],
	bsp2015eb: [
		[ 'Genesis', 1, 16, 'kɔ kəndɛt yi' ],
	],
	bwu2003eb: [
		[ 'Matthew', 27, 37, 'KA JUUMA NAAWA ALE NNA' ],
	],
	cekak2019eb: [
		[ 'Exodus', 3, 14, 'KAI LOE KAI NI' ],
	],
	cko2009eb: [
		[ 'Matthew', 1, 23, 'Emanuwɛli' ],
	],
	con2012eb: [
		[ 'Genesis', 49, 3, 'Rubén' ],
	],
	ded2005eb: [
		[ 'Psalms', 2, 2, 'KEBU' ],
		[ 'Psalms', 119, 33, 'KEBU' ],
	],
	englsv2020eb: [
		[ 'Genesis', 3, 16, '[[or' ],
	],
	engoke1865eb: [
		[ 'Genesis', 2, 18, 'kenegdo' ],
	],
	engweb2025eb: [
		[ 'Numbers', 21, 14, 'Wars' ],
		[ 'Ezra', 8, 2, 'Phinehas,' ],
		[ 'Nehemiah', 7, 8, 'Parosh:' ],
	],
	epo1910eb: [
		[ 'Esther', 9, 26, 'pur' ],
	],
	ghs1975eb: [
		[ 'Matthew', 12, 6, 'Qoberobaho poma qesaqesa hiiroraiho goottaeke ana eetorai oonihe baruna heenaho tete oho dza minake eetorai.' ],
	],
	gofE2011eb: [
		[ 'John', 8, 24, 'ታኒ ታና ጊዴይሳ' ],
	],
	gofR2011eb: [
		[ 'John', 8, 24, 'Taani Tana Gideyssa' ],
	],
	gofwftw2011eb: [
		[ 'John', 8, 24, 'Taani Tana Gideyssa' ],
	],
	gup2018eb: [
		[ 'Acts', 6, 9, 'Ngalengngarre nawu bininj minj kabirribongdi.' ],
	],
	hvn2016eb: [
		[ 'Mark', 5, 9, 'Legion' ],
	],
	ign2012eb: [
		[ 'Matthew', 1, 21, 'JESÚS' ],
	],
	iqw2014eb: [
		[ 'Exodus', 3, 14, '“YA BỤ ONYE YA BỤ.' ],
	],
	ixlN2008eb: [
		[ 'Matthew', 8, 20, 'VIKꞌAOL U NAJEꞌ' ],
	],
	kbc2012eb: [
		[ 'Matthew', 27, 38, '“NIǤIDOA JESUS, NINIONIGI-ELIODI JUDEUTEDI.”' ],
	],
	kbh2009eb: [
		[ 'Matthew', 27, 37, 'MUA JESÚS ENDMËNA, CHË JUDIËNGBE REY' ],
	],
	klt2013eb: [
		[ 'Ruth', 1, 6, 'Táwi' ],
	],
	kue2008eb: [
		[ 'Matthew', 27, 37, 'I YESUS, JUDA YOMBA YE KINGNO' ],
	],
	kyz2012eb: [
		[ 'Matthew', 1, 22, 'Emanueu' ],
	],
	latVUC1880eb: [
		[ 'Psalms', 118, 1, '[Aleph' ],
	],
	lbv2024eb: [
		[ 'Matthew', 27, 37, '“Nini ne Iesu, eorong te eme Judaia.”' ],
	],
	lwo2003eb: [
		[ 'Matthew', 27, 37, '“RUOHDH YAA JUDEA.”' ],
	],
	mal2017eb: [
		[ 'Psalms', 5, 1, 'യഹോവേ, എന്റെ വാക്കുകൾ കേൾക്കണമേ;' ],
	],
	mamC2009eb: [
		[ 'Matthew', 27, 46, 'Eli, Eli, ¿Lama sabactani?' ],
	],
	mcp2014eb: [
		[ 'Matthew', 27, 46, '«Eli, Eli, lemá sabakʉtáni?»' ],
	],
	med1995eb: [
		[ 'Matthew', 2, 22, '“Wu ei mbi tek, ‘Nasaret wu ei,’”' ],
	],
	meq2012eb: [
		[ 'Matthew', 2, 11, 'eŋseŋs' ],
	],
	meu1973eb: [
		[ 'Genesis', 2, 11, 'gold' ],
	],
	mfh2019eb: [
		[ 'Matthew', 27, 33, 'Gol\u00adgo\u00adta' ],
	],
	mge2019eb: [
		[ 'John', 1, 38, 'Rabi' ],
	],
	mkj2019eb: [
		[ 'Matthew', 21, 42, 'Koaunno' ],
	],
	mle2001eb: [
		[ 'Matthew', 2, 4, 'pris' ],
	],
	mni2022eb: [
		[ 'Matthew', 4, 7, 'MAPU IBUNGO' ],
	],
	moa2005eb: [
		[ 'Mark', 5, 41, '«Talita kumi!' ],
	],
	mta2020eb: [
		[ 'John', 1, 38, 'Rabi' ],
	],
	nho2009eb: [
		[ 'Matthew', 27, 46, '“Eli, Eli, lema sabaktani?”' ],
	],
	nmws2016eb: [
		[ 'Matthew', 27, 46, '“Eloi, eloi, lama sabaktani?' ],
	],
	ntr2005eb: [
		[ 'Matthew', 27, 38, '“KEI YƐNA YESU, GYUDATENA GYOO ŊON.”' ],
	],
	nyf2004eb: [
		[ 'Matthew', 27, 37, 'Yuyu Ni Jesu, Muthawali Wa Ayahudi.' ],
	],
	prfNT2012eb: [
		[ 'I Corinthians', 16, 22, 'Marana tha' ],
	],
	stweb: [
		[ 'Matthew', 1, 6, 'king' ],
	],
	taq2003eb: [
		[ 'Matthew', 27, 46, 'lama săbăxtani?' ],
	],
	tbl2007eb: [
		[ 'Matthew', 27, 46, '“Eli, Eli, lema sabachthani?”' ],
	],
	vlsJoNT: [
		[ 'Luke', 4, 24, 'zeide Hij,' ],
	],
	xrb1993eb: [
		[ 'Matthew', 27, 37, '«yesu kẽ nwo ne, yiifee- yĩŋfua.»' ],
	],
	xsb1999eb: [
		[ 'Mark', 5, 41, '“Talita, kumi.”' ],
	],
	xuo2013eb: [
		[ 'Matthew', 2, 11, 'mir' ],
	],
};

const getFile = ( version ) =>
	new URL( `../public/bibles/${ version }.json`, import.meta.url );

for ( const [ version, words ] of Object.entries( expected ) ) {
	const file = getFile( version );
	// The Bibles aren't checked out on GitHub, where these tests are skipped.
	const skip = ! existsSync( file ) && `${ version }.json is not checked out`;

	test( `${ version } has the words its module marks up`, { skip }, () => {
		const { books } = JSON.parse( readFileSync( file, 'utf8' ) );
		for ( const [ book, chapter, verse, text ] of words ) {
			const found = books[ book ][ chapter - 1 ][ verse - 1 ];
			assert.ok(
				Array.isArray( found ) &&
					found.some( ( [ word ] ) => word === text ),
				`${ book } ${ chapter }:${ verse } has no "${ text }"`
			);
		}
	} );
}

// Their modules mark the psalms' own titles as headings, which the converter
// leaves out, so converting them again loses the titles.
const titles = {
	JapKougo: [ 3, 'ダビデがその' ],
	NorthernAzeri: [ 58, 'Musiqi rəhbəri üçün.' ],
	SpaRV1909: [ 4, 'Al Músico' ],
};

for ( const [ version, [ psalm, start ] ] of Object.entries( titles ) ) {
	const file = getFile( version );
	const skip = ! existsSync( file ) && `${ version }.json is not checked out`;

	test( `${ version } keeps the titles of its psalms`, { skip }, () => {
		const { books } = JSON.parse( readFileSync( file, 'utf8' ) );
		assert.ok(
			books.Psalms[ psalm - 1 ][ 0 ].some( ( [ word ] ) =>
				word.startsWith( start )
			)
		);
	} );
}
