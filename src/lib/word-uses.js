// Words used this often are too slow to list.
const MAX_USES = 1000;

/**
 * What word details needs to do next to list a word's uses.
 *
 * @param {Object}  options
 * @param {Array=}  options.results     The uses, once they are in.
 * @param {Object=} options.versionData The version's data from the store:
 *                                      undefined before it is asked for and
 *                                      {} while it loads.
 * @param {number=} options.count       How often the word is used.
 * @return {?string} 'fetch' to load the version, 'search' to find the uses
 *                   in it, or null for nothing.
 */
export function nextStepForUses( { results, versionData, count } ) {
	if ( results || ! ( count < MAX_USES ) ) {
		return null;
	}
	if ( ! versionData || ! Object.keys( versionData ).length ) {
		return 'fetch';
	}
	return 'search';
}
