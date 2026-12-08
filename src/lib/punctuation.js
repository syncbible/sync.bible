// Words that attach to the word before them, with no space: punctuation,
// closing quotes and brackets, and the "’s" after "LORD" in "the LORD’s".
export function startsWithPunctuation( word ) {
	return /^[.)?!:;,’”»\]}]/.test( word );
}
