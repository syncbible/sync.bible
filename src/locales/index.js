/**
 * Interface translations, keyed by locale code.
 *
 * Each locale maps the English interface text to its translation. Missing
 * strings fall back to English. To add a language, add a JSON file here, and
 * (if the Bible versions use a different language code) add an alias in
 * src/lib/i18n.js.
 *
 * Each language is its own file in the build, loaded only when it's used
 * (see loadLocale in src/lib/i18n.js), so English-only visitors don't
 * download every translation.
 */
const loaders = import.meta.glob( './*.json', { import: 'default' } );

const localeLoaders = { en: () => Promise.resolve( {} ) };
Object.keys( loaders ).forEach( ( path ) => {
	localeLoaders[ path.replace( './', '' ).replace( '.json', '' ) ] =
		loaders[ path ];
} );

export default localeLoaders;
