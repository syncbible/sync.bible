"""Convert the Revised English Version (REV) export into public/bibles/REV.json.

The REV is used by permission of Spirit & Truth Fellowship International.
Download the export (the permission link is in Ben's email from them) with
  https://revbible.com/jsonrevexport.php?permission=...&autorun=1&what=bible
then run:
  python3 scripts/rev-to-json.py path/to/export.json public/bibles/REV.json

The export isn't valid JSON (some footnotes contain unescaped quotes), so each
verse record is read on its own.

- Verses use KJV numbering, like the other versions: 3 John 1:15 joins 1:14.
- Psalm superscriptions are part of the text, so they start verse 1. Headings
  added by the translators are left out: section headings, the Psalm book
  divisions ("BOOK I"), the Hebrew letters in Psalm 119 and Lamentations, the
  speakers in the Song of Songs, and notes like "End of Original Text of Mark".
- Habakkuk 3:19's closing note to the music director is part of the text, so
  it ends that verse.
- Each verse is a list of words, like the versions with Strong's numbers, so
  that the REV's markings are kept: words the translators added (in italics in
  the REV) are labelled `added`, as in the ASV, and the New Testament's
  quotations of the Old Testament (in bold in the REV) are labelled `quote`.
  Runs of words with the same label are kept together, as one entry.
- Footnotes, footnote markers and formatting codes are removed.
"""
import html
import json
import re
import sys

RECORD = re.compile(
	r'\{"book":"(.*?)", "chapter":(\d+), "verse":(\d+), "heading":"(.*?)", '
	r'"superscript":"(.*?)", "paragraph":(\d+), "style":(\d+), '
	r'"footnotes":"(.*?)", "versetext":"(.*?)"\}(?=,\{"book"|\]\})',
	re.S,
)

# The REV's book names, in order, and the names sync.bible uses.
BOOKS = {
	'1 Samuel': 'I Samuel', '2 Samuel': 'II Samuel', '1 Kings': 'I Kings',
	'2 Kings': 'II Kings', '1 Chronicles': 'I Chronicles',
	'2 Chronicles': 'II Chronicles', 'Song of Songs': 'Song of Solomon',
	'1 Corinthians': 'I Corinthians', '2 Corinthians': 'II Corinthians',
	'1 Thessalonians': 'I Thessalonians', '2 Thessalonians': 'II Thessalonians',
	'1 Timothy': 'I Timothy', '2 Timothy': 'II Timothy', '1 Peter': 'I Peter',
	'2 Peter': 'II Peter', '1 John': 'I John', '2 John': 'II John',
	'3 John': 'III John', 'Revelation': 'Revelation of John',
}

# Punctuation the app puts straight after the word before, without a space
# (see needsSpaceBefore in src/lib/punctuation.js).
ATTACHES = re.compile( r'[,.;:!?)\]”…]|’(?![A-Z])' )

# Verses that KJV numbering joins to the verse before.
JOIN_TO_PREVIOUS = { ( '3 John', 1, 15 ) }


def unescape_json( text ):
	try:
		return json.loads( '"' + text + '"' )
	except ValueError:
		return text.replace( '\\"', '"' ).replace( '\\/', '/' )


def clean( text ):
	"""Plain text, without footnote markers, codes or HTML."""
	return ' '.join( text for text, _ in segments( text ) )


def segments( text ):
	"""The text as ( words, label ) pairs, label being None, 'added', 'quote'
	or 'added quote'."""
	text = re.sub( r'\[fn\]', '', text )
	text = re.sub( r'\[/?[a-z]+\]', ' ', text )  # [hp], [br], [pg], [bq] ...
	text = text.replace( '~', '' )  # marks Mark 16:9-20, which keeps its [[ ]]
	pieces = []
	added = quote = False
	for part in re.split( r'(</?(?:em|strong)>)', text ):
		if part in ( '<em>', '</em>' ):
			added = part == '<em>'
		elif part in ( '<strong>', '</strong>' ):
			quote = part == '<strong>'
		elif part:
			label = ' '.join(
				name for name, on in ( ( 'added', added ), ( 'quote', quote ) )
				if on
			) or None
			part = re.sub( r'<[^>]+>', '', html.unescape( part ) )
			part = re.sub( r'\s+', ' ', part )
			# A space between two labels belongs to neither.
			if pieces and pieces[ -1 ][ 1 ] == label:
				pieces[ -1 ][ 0 ] += part
			else:
				pieces.append( [ part, label ] )
	result = []
	for i, ( part, label ) in enumerate( pieces ):
		if not part.strip():
			continue
		joined = (
			result
			and not part[ 0 ].isspace()
			and not pieces[ i - 1 ][ 0 ][ -1:].isspace()
		)
		if joined and not ATTACHES.match( part ):
			# A label that starts or ends inside a word, or next to a hyphen
			# or dash, where the app would put a space: give the whole word
			# the label before, rather than split it.
			word = re.match( r'\S+', part ).group()
			result[ -1 ][ 0 ] += word
			part = part[ len( word ): ]
			if not part.strip():
				continue
		if result and result[ -1 ][ 1 ] == label:
			# The same label again, after a footnote marker or a stray tag.
			space = ' ' if joined is False or part[ 0 ].isspace() else ''
			result[ -1 ][ 0 ] += space + part.strip()
			continue
		result.append( [ part.strip(), label ] )
	return [ ( part, label ) for part, label in result ]


def words( text ):
	return [
		[ part, label ] if label else [ part ]
		for part, label in segments( text )
	]


def psalm_superscription( text ):
	# Drop the Psalm book divisions ("BOOK I") and the Psalm 119 letters.
	lines = [ clean( line ) for line in re.split( r'\[br\]', text ) ]
	lines = [
		line for line in lines
		if line and not re.fullmatch( r'BOOK [IV]+|[A-Z ]+', line )
	]
	return ' '.join( lines )


def convert( source ):
	books = {}
	for match in RECORD.finditer( source ):
		book, chapter, verse, _, superscript, _, _, _, text = match.groups()
		chapter, verse = int( chapter ), int( verse )
		if chapter == 0:
			continue
		verse_words = words( unescape_json( text ) )
		superscript = unescape_json( superscript )
		if book == 'Psalms' and verse == 1 and superscript:
			title = psalm_superscription( superscript )
			if title:
				verse_words.insert( 0, [ title ] )
		if ( book, chapter, verse ) == ( 'Habakkuk', 3, 19 ):
			verse_words.append( [ clean( superscript ) ] )

		chapters = books.setdefault( BOOKS.get( book, book ), [] )
		while len( chapters ) < chapter:
			chapters.append( [] )
		verses = chapters[ chapter - 1 ]
		if ( book, chapter, verse ) in JOIN_TO_PREVIOUS:
			verses[ -1 ] = verses[ -1 ] + verse_words
			continue
		if len( verses ) != verse - 1:
			raise ValueError( f'Unexpected verse {book} {chapter}:{verse}' )
		verses.append( verse_words )
	return books


def main():
	source = open( sys.argv[ 1 ], encoding='utf-8' ).read()
	books = convert( source )
	data = {
		'version': 'REV',
		'versionName': 'Revised English Version',
		'meta': {
			'description': 'Revised English Version',
			'source': 'https://revbible.com/',
			'language': 'en',
			'license': 'Used by permission',
			'copyright': 'Revised English Version® (REV®) Copyright © 2026 by Spirit & Truth Fellowship International. All rights reserved.',
		},
		'books': books,
	}
	with open( sys.argv[ 2 ], 'w', encoding='utf-8' ) as out:
		json.dump( data, out, ensure_ascii=False, separators=( ',', ':' ) )


if __name__ == '__main__':
	main()
