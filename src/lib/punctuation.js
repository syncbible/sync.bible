// Spacing between words. Each word is shown with a space before it, except:
//
// - words starting with punctuation that belongs to the word before:
//   closing brackets and quotes, full stops, commas and the like in any
//   script (。，、 ، ؛ ؟ । ။ ׃ · …), hyphens and the Hebrew maqaf (־), and
//   ’ as in "the LORD’s";
// - words after a dash closed up to the word before ("earth—that");
// - words between Chinese or Japanese characters, which aren't spaced,
//   except the honorific space before 神 in the Chinese Union Version;
// - words after opening punctuation (( “ ‘ « ¿ ¡) that stands on its own or
//   after a space, or after a maqaf.
//
// Straight quotes, *, /, †, ¶ and long dashes on their own are left spaced,
// because they can go either way.

// Greek critical apparatus signs that open a variant reading (⸀ ⸁ ⸂ ⸄ ⸉ ⸋,
// also numbered, like ⸂2) keep their space before and none after; ⸌ ⸍
// close one (Unicode calls them opening); the insertion mark ⸆ stands on its
// own. ’ before a capital, ¡ or ¿ opens a quote.
const ATTACHES_TO_PREVIOUS =
	/^(?![⸀⸁⸂⸄⸆⸉⸋¿¡"'*†‡¶§/\\#%&@׀]|’(?=[\p{Lu}¡¿]))[\p{Pe}\p{Pf}\p{Po}\-‐‑־⸌⸍]/u;
// Opening brackets ( [ 「 『 （ „ always open what follows. Opening quotes
// “ ‘ « ‹ only when they stand alone or after a space ("said, “"), because
// German closes quotes with “ (as in „Text“).
const OPENS_NEXT =
	/\p{Ps}$|(?:^|\s)(?![⸌⸍])[\p{Pi}¿¡]+$|־$|[⸀⸁⸂⸄⸉⸋]\d*$|[\p{L}\p{N}][—―–]$/u;

export function startsWithPunctuation( word ) {
	return typeof word === 'string' && ATTACHES_TO_PREVIOUS.test( word );
}

export function endsWithOpeningPunctuation( word ) {
	return typeof word === 'string' && OPENS_NEXT.test( word );
}

const CJK =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303F\uFF00-\uFFEF―…・ー]/u;

function isChinese( version ) {
	return typeof version === 'string' && /^(Chi|cmn)/.test( version );
}

// Whether to put a space between the previous word's text and this one.
export function needsSpaceBefore( word, previousText, version ) {
	if ( ! previousText ) {
		return false;
	}
	if (
		typeof word === 'string' &&
		CJK.test( word.charAt( 0 ) ) &&
		CJK.test( previousText.slice( -1 ) )
	) {
		return isChinese( version ) && word.startsWith( '神' );
	}
	return (
		! startsWithPunctuation( word ) &&
		! endsWithOpeningPunctuation( previousText )
	);
}
