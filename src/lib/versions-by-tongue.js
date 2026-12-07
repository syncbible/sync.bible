import bible from '../data/bible.js';

// Every supported version, grouped by language (tongue), in the order they're
// listed in bible.js. Built once, because looping over every language and
// scanning every version for each one (170 × 1,600) was slow enough to delay
// opening panels and changing chapter.
const versionsByTongue = {};
Object.keys( bible.Data.tongues ).forEach( ( tongue ) => {
	versionsByTongue[ tongue ] = [];
} );
Object.keys( bible.Data.supportedVersions ).forEach( ( version ) => {
	const { tongue } = bible.Data.supportedVersions[ version ];
	if ( versionsByTongue[ tongue ] ) {
		versionsByTongue[ tongue ].push( version );
	}
} );

export default versionsByTongue;
