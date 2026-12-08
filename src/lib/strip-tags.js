// Remove markup tags left in plain-text verses: OSIS and HTML tags
// (<hi type="italic">, </div>, <br />) and GBF formatting codes (<FI>, <Fi>,
// <FO>, <CM>, <WAHb>). Text in angle-bracket quotes, like
// <<A Psalm of David>> or <<Haw>>, is kept.
const TAG =
	/<\/?(?:[a-z][\w:.-]*|[FCTPQD][A-Za-z]|R[BFf]|J[A-Z]|W[A-Z][A-Za-z0-9]*)(?:\s[^<>]*)?\/?>/g;

export function stripTags( text ) {
	return typeof text === 'string' ? text.replace( TAG, '' ) : text;
}
