"""
Generate verse timings for chapter recordings that don't have them, by
transcribing each chapter with Whisper (word timestamps) and matching the
words against the verse text in public/bibles.

Phase 1 prototype, see docs/audio.md ("Generating verse timings").

    python scripts/verse-timings/align.py \
        --version BSB --audio-dir <dir of BSB_08_Rut_001.mp3 ...> --file-prefix BSB \
        --books Rut,Jhn,Psa:119 --out <output dir>

Writes <out>/<Book>.json in the same format as public/audio-timings/gbt
(an array of chapters, each an array of verse start times in seconds, null
where a verse couldn't be timed) and <out>/report.json with quality figures.
"""

import argparse
import difflib
import json
import os
import random
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

# Book names as used in public/bibles, in canonical order, with their
# openbible.com file codes.
BOOKS = [
	( 'Genesis', 'Gen' ), ( 'Exodus', 'Exo' ), ( 'Leviticus', 'Lev' ), ( 'Numbers', 'Num' ),
	( 'Deuteronomy', 'Deu' ), ( 'Joshua', 'Jos' ), ( 'Judges', 'Jdg' ), ( 'Ruth', 'Rut' ),
	( 'I Samuel', '1Sa' ), ( 'II Samuel', '2Sa' ), ( 'I Kings', '1Ki' ), ( 'II Kings', '2Ki' ),
	( 'I Chronicles', '1Ch' ), ( 'II Chronicles', '2Ch' ), ( 'Ezra', 'Ezr' ), ( 'Nehemiah', 'Neh' ),
	( 'Esther', 'Est' ), ( 'Job', 'Job' ), ( 'Psalms', 'Psa' ), ( 'Proverbs', 'Pro' ),
	( 'Ecclesiastes', 'Ecc' ), ( 'Song of Solomon', 'Sng' ), ( 'Isaiah', 'Isa' ), ( 'Jeremiah', 'Jer' ),
	( 'Lamentations', 'Lam' ), ( 'Ezekiel', 'Ezk' ), ( 'Daniel', 'Dan' ), ( 'Hosea', 'Hos' ),
	( 'Joel', 'Jol' ), ( 'Amos', 'Amo' ), ( 'Obadiah', 'Oba' ), ( 'Jonah', 'Jon' ),
	( 'Micah', 'Mic' ), ( 'Nahum', 'Nam' ), ( 'Habakkuk', 'Hab' ), ( 'Zephaniah', 'Zep' ),
	( 'Haggai', 'Hag' ), ( 'Zechariah', 'Zec' ), ( 'Malachi', 'Mal' ), ( 'Matthew', 'Mat' ),
	( 'Mark', 'Mrk' ), ( 'Luke', 'Luk' ), ( 'John', 'Jhn' ), ( 'Acts', 'Act' ),
	( 'Romans', 'Rom' ), ( 'I Corinthians', '1Co' ), ( 'II Corinthians', '2Co' ), ( 'Galatians', 'Gal' ),
	( 'Ephesians', 'Eph' ), ( 'Philippians', 'Php' ), ( 'Colossians', 'Col' ), ( 'I Thessalonians', '1Th' ),
	( 'II Thessalonians', '2Th' ), ( 'I Timothy', '1Ti' ), ( 'II Timothy', '2Ti' ), ( 'Titus', 'Tts' ),
	( 'Philemon', 'Phm' ), ( 'Hebrews', 'Heb' ), ( 'James', 'Jas' ), ( 'I Peter', '1Pe' ),
	( 'II Peter', '2Pe' ), ( 'I John', '1Jn' ), ( 'II John', '2Jn' ), ( 'III John', '3Jn' ),
	( 'Jude', 'Jud' ), ( 'Revelation of John', 'Rev' ),
]

PUNCTUATION_BEFORE = re.compile( r'^[.,;:!?)\]’”]' )
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()


def number_words( n ):
	if n < 20:
		return ONES[ n ]
	if n < 100:
		return TENS[ n // 10 ] + ( '' if n % 10 == 0 else ' ' + ONES[ n % 10 ] )
	if n < 1000:
		rest = n % 100
		return ONES[ n // 100 ] + ' hundred' + ( '' if rest == 0 else ' ' + number_words( rest ) )
	if n < 1000000:
		rest = n % 1000
		return number_words( n // 1000 ) + ' thousand' + ( '' if rest == 0 else ' ' + number_words( rest ) )
	return str( n )


def normalise( text ):
	"""Words for matching: lower case, numbers spelled out, no punctuation."""
	text = re.sub( r'<[^>]+>', ' ', text )
	text = re.sub( r'(\d),(\d{3})', r'\1\2', text )
	text = re.sub( r'\d+', lambda m: ' ' + number_words( int( m.group() ) ) + ' ', text )
	text = text.lower().replace( '’', '' ).replace( "'", '' )
	text = re.sub( r'[^a-z]+', ' ', text )
	return text.split()


def verse_text( verse ):
	"""Plain text for a verse: a string, or a list of [word, strongs, ...] entries."""
	if not verse:
		return ''
	if isinstance( verse, str ):
		return re.sub( r'\s+', ' ', re.sub( r'<[^>]+>', ' ', verse ) ).strip()
	text = ''
	for word in verse:
		value = re.sub( r'<[^>]+>', '', word[ 0 ] ) if word and isinstance( word[ 0 ], str ) else ''
		if not value:
			continue
		text += ( '' if not text or PUNCTUATION_BEFORE.match( value ) else ' ' ) + value
	return text


def load_audio( path ):
	"""16 kHz mono samples, decoded by the ffmpeg command. (The PyAV decoder
	faster-whisper uses by default stops after a few seconds of some files,
	e.g. openbible.com's recordings by David.)"""
	import numpy

	result = subprocess.run(
		[ 'ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 's16le', '-' ],
		capture_output=True, check=True,
	)
	return numpy.frombuffer( result.stdout, numpy.int16 ).astype( numpy.float32 ) / 32768.0


def longest_gap( words, duration ):
	"""The longest stretch of the recording with no transcribed words starting
	in it. (Word ends aren't used: a word can be stretched over a skipped
	stretch.)"""
	times = [ 0.0 ] + [ start for _, start, _ in words ] + [ duration ]
	return max( b - a for a, b in zip( times, times[ 1: ] ) )


def whisper_words( model, audio, **options ):
	# faster-whisper occasionally fails while working out word times
	# (an IndexError in find_alignment); decoding again with a little
	# randomness usually gets past it.
	for temperature in ( 0.0, 0.2, 0.4 ):
		try:
			segments, _ = model.transcribe(
				audio, language='en', word_timestamps=True, beam_size=5, condition_on_previous_text=False,
				temperature=temperature, **options,
			)
			return [
				( token, word.start, word.end )
				for segment in segments for word in segment.words or [] for token in normalise( word.word )
			]
		except IndexError as error:
			print( f'Transcription failed ({ error }), retrying', flush=True )
	raise RuntimeError( 'Could not transcribe' )


def transcribe( model, path, cache=None ):
	if cache and os.path.exists( cache ):
		saved = json.load( open( cache ) )
		return [ tuple( w ) for w in saved[ 'words' ] ], saved[ 'duration' ]
	audio = load_audio( path )
	duration = len( audio ) / 16000
	words = whisper_words( model, audio )
	# Whisper sometimes skips long stretches of speech, especially in short
	# recordings with synthetic voices. Its voice activity filter usually
	# avoids that, so try it when there's a long gap and keep whichever
	# transcript has more words.
	if longest_gap( words, duration ) > 6:
		filtered = whisper_words( model, audio, vad_filter=True )
		if len( filtered ) > len( words ):
			words = filtered
	if cache:
		json.dump( { 'words': words, 'duration': duration }, open( cache, 'w' ) )
	return words, duration


def clip_words( model, audio, start, length, temperature=0.0, vad_filter=False ):
	"""Transcribe part of a recording on its own, with times relative to the whole recording."""
	with tempfile.TemporaryDirectory() as tmp:
		clip = os.path.join( tmp, 'clip.wav' )
		subprocess.run(
			[ 'ffmpeg', '-v', 'error', '-ss', str( start ), '-t', str( length ), '-i', audio, '-ac', '1', '-ar', '16000', clip ],
			check=True,
		)
		try:
			segments, _ = model.transcribe(
				clip, language='en', beam_size=5, condition_on_previous_text=False, word_timestamps=True,
				temperature=temperature, vad_filter=vad_filter,
			)
			return [ ( token, w.start + start, w.end + start ) for s in segments for w in s.words for token in normalise( w.word ) ]
		except IndexError:
			return []


def silences( audio ):
	"""Pauses in the recording, as ( start, end ) pairs in seconds."""
	result = subprocess.run(
		[ 'ffmpeg', '-v', 'info', '-i', audio, '-af', 'silencedetect=n=-35dB:d=0.2', '-f', 'null', '-' ],
		capture_output=True, text=True, check=True,
	)
	starts = [ float( m ) for m in re.findall( r'silence_start: ([\d.]+)', result.stderr ) ]
	ends = [ float( m ) for m in re.findall( r'silence_end: ([\d.]+)', result.stderr ) ]
	return list( zip( starts, ends ) )


def snap_to_pauses( starts, pauses ):
	"""Whisper's word times can be a few tenths of a second out. Where a pause
	ends just around a verse start, start the verse just before the speech
	after that pause instead."""
	result, previous = [], -1.0
	for s in starts:
		if s is not None:
			near = [ end for begin, end in pauses if s - 0.8 <= end <= s + 0.5 ]
			if near:
				s = round( max( min( near, key=lambda end: abs( end - s ) ) - 0.15, previous + 0.3, 0.0 ), 2 )
			previous = s
		result.append( s )
	return result


def pieces_words( model, audio, begin, end, pauses ):
	"""Transcribe a stretch in pieces of up to about 10 seconds, cut at pauses.
	Whisper keeps skipping some stretches (synthetic voices especially)
	however they're decoded, but usually not when given them a bit at a time."""
	cuts = [ begin ]
	for pause_start, pause_end in pauses:
		middle = ( pause_start + pause_end ) / 2
		if cuts[ -1 ] + 4 <= middle < end - 2:
			if middle - cuts[ -1 ] >= 10 or not any( cuts[ -1 ] + 4 <= ( a + b ) / 2 <= cuts[ -1 ] + 10 for a, b in pauses if ( a + b ) / 2 > middle ):
				cuts.append( middle )
	cuts.append( end )
	words = []
	for a, b in zip( cuts, cuts[ 1: ] ):
		words += clip_words( model, audio, a, b - a )
	return words


def repair_estimates( model, audio, verses, words, duration, starts, estimated, pauses=() ):
	"""Whisper sometimes skips a stretch of a long recording. For verses that
	had to be estimated, transcribe just the stretch between their timed
	neighbours again and match those verses against it."""
	starts = list( starts )
	i = 0
	while i < len( verses ):
		if not estimated[ i ]:
			i += 1
			continue
		j0 = i - 1
		while j0 >= 0 and ( starts[ j0 ] is None or estimated[ j0 ] ):
			j0 -= 1
		j1 = i + 1
		while j1 < len( verses ) and ( starts[ j1 ] is None or estimated[ j1 ] ):
			j1 += 1
		begin = starts[ j0 ] if j0 >= 0 else 0.0
		end = starts[ j1 ] if j1 < len( verses ) else duration
		first = max( j0, 0 )
		# Whisper can skip the same stretch again; a little randomness in the
		# decoding (temperature) or its voice activity filter usually gets it
		# to transcribe it.
		for temperature, vad_filter in ( ( 0.0, False ), ( 0.2, False ), ( 0.0, True ), ( 0.4, False ), ( None, None ) ):
			if temperature is None:
				local = pieces_words( model, audio, begin, end + 0.5, pauses )
			else:
				local = clip_words( model, audio, begin, end - begin + 0.5, temperature, vad_filter )
			sub, _, sub_estimated, _, _ = align_chapter( verses[ first:j1 ], local, end )
			for k in range( i, j1 ):
				if estimated[ k ] and verses[ k ] and not sub_estimated[ k - first ] and sub[ k - first ] is not None:
					starts[ k ] = sub[ k - first ]
					estimated[ k ] = False
			if not any( estimated[ k ] and verses[ k ] for k in range( i, j1 ) ):
				break
		i = j1
	return starts, estimated


def align_chapter( verses, words, duration ):
	"""Verse start times from the transcript words, plus quality figures per verse."""
	ref, ref_verse = [], []
	for index, verse in enumerate( verses ):
		for token in normalise( verse_text( verse ) ):
			ref.append( token )
			ref_verse.append( index )

	hyp = [ token for token, _, _ in words ]
	matcher = difflib.SequenceMatcher( None, ref, hyp, autojunk=False )
	ref_to_hyp = {}
	for block in matcher.get_matching_blocks():
		for k in range( block.size ):
			ref_to_hyp[ block.a + k ] = block.b + k

	spans, coverage = [], []
	position = 0
	for index, verse in enumerate( verses ):
		count = sum( 1 for v in ref_verse if v == index )
		spans.append( list( range( position, position + count ) ) )
		position += count
		matched = [ i for i in spans[ -1 ] if i in ref_to_hyp ]
		coverage.append( len( matched ) / count if count else None )

	# A verse starts at the first of its opening words that is matched along
	# with the word after it (a lone matched word is often a common word such
	# as "the" or "may" matched in the wrong place), stepping back by an
	# average word length for any unmatched words before it. Verses with too
	# few matched words, or whose anchor lands after the next verse's words,
	# are estimated from their neighbours instead.
	def anchored( i, span ):
		if i not in ref_to_hyp:
			return False
		return len( span ) == 1 or ( i + 1 in span and ref_to_hyp.get( i + 1 ) == ref_to_hyp[ i ] + 1 )

	anchors = []
	for index, span in enumerate( spans ):
		anchor = None
		# Some verses carry text that isn't read (the KJV's subscriptions to
		# the epistles), so enough matched words among the first 12 will do.
		lead = span[ :12 ]
		lead_coverage = sum( 1 for i in lead if i in ref_to_hyp ) / len( lead ) if lead else 0
		if coverage[ index ] is not None and max( coverage[ index ], lead_coverage ) >= 0.34:
			for offset, i in enumerate( span[ :6 ] ):
				if anchored( i, span ):
					anchor = ( ref_to_hyp[ i ], offset )
					break
		anchors.append( anchor )
	starts = []
	for index, anchor in enumerate( anchors ):
		later = [ ref_to_hyp[ i ] for span in spans[ index + 1:index + 2 ] for i in span if i in ref_to_hyp ]
		if anchor is None or ( later and anchor[ 0 ] >= min( later ) ):
			starts.append( None )
		else:
			starts.append( words[ anchor[ 0 ] ][ 1 ] - anchor[ 1 ] * 0.3 )

	# Fill gaps in proportion to the length of the verses in between, and
	# keep times increasing.
	# Verses missing from the text (a gap in public/bibles, or a verse the
	# translation leaves out) are timed too, as if of typical length, so the
	# player can still start near them; a missing first verse starts at 0.
	known = [ ( i, s ) for i, s in enumerate( starts ) if s is not None ]
	estimated = [ s is None for s in starts ]
	lengths = [ len( verse_text( v ) ) if v else 0 for v in verses ]
	typical = sorted( n for n in lengths if n )[ len( [ n for n in lengths if n ] ) // 2 ] if any( lengths ) else 1
	lengths = [ n or typical for n in lengths ]
	for i, s in enumerate( starts ):
		if s is None:
			# The start and end of the recording stand in for missing neighbours.
			before = [ ( -1, 0.0 ) ] + [ ( j, t ) for j, t in known if j < i ]
			after = [ ( j, t ) for j, t in known if j > i ] + [ ( len( verses ), duration ) ]
			( j0, t0 ), ( j1, t1 ) = before[ -1 ], after[ 0 ]
			if j0 < 0 and not verses[ i ]:
				starts[ i ] = 0.0
				continue
			done, total = sum( lengths[ max( j0, 0 ):i ] ), sum( lengths[ max( j0, 0 ):j1 ] )
			starts[ i ] = t0 + ( t1 - t0 ) * done / max( total, 1 )
	result, previous = [], -1.0
	for s in starts:
		if s is None:
			result.append( None )
			continue
		s = max( s - 0.1, previous + 0.3, 0.0 )
		result.append( round( s, 2 ) )
		previous = s

	speeds = reading_speeds( verses, result, duration )
	return result, coverage, estimated, speeds, len( ref_to_hyp ) / max( len( ref ), 1 )


def reading_speeds( verses, starts, duration ):
	"""Reading speed per timed verse (characters per second), to catch implausible spans."""
	speeds = []
	timed = [ i for i, s in enumerate( starts ) if s is not None ]
	for n, i in enumerate( timed ):
		end = starts[ timed[ n + 1 ] ] if n + 1 < len( timed ) else duration
		length = len( verse_text( verses[ i ] ) )
		speeds.append( length / max( end - starts[ i ], 0.01 ) if length else None )
	return speeds


def check_start( model, audio, start, verse ):
	"""Independent check: transcribe a short clip around the start on its own,
	find the verse's opening words in it and return how far after the start
	they begin (None if they can't be found). A clip beginning mid-speech
	often loses its first words, so it starts 2 seconds early."""
	lead = min( 2.0, start )
	heard = [ ( token, at - start ) for token, at, _ in clip_words( model, audio, start - lead, lead + 6 ) ]
	expected = normalise( verse_text( verse ) )[ :3 ]
	tokens = [ t for t, _ in heard ]
	best, where = 0, None
	for k in range( len( tokens ) ):
		ratio = difflib.SequenceMatcher( None, ' '.join( expected ), ' '.join( tokens[ k:k + len( expected ) ] ) ).ratio()
		if ratio > best:
			best, where = ratio, k
	offset = round( heard[ where ][ 1 ], 2 ) if where is not None and best >= 0.75 else None
	return offset, ' '.join( tokens ), ' '.join( expected )


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument( '--version', required=True, help='Version file in public/bibles, e.g. BSB' )
	parser.add_argument( '--audio-dir', required=True, help='Where the MP3s are, or are downloaded to with --audio-url' )
	parser.add_argument( '--audio-url', help='Download each MP3 from here (and delete it afterwards) when not in --audio-dir, e.g. https://openbible.com/audio/souer/' )
	parser.add_argument( '--report', help='Where to write report.json (default: in --out)' )
	parser.add_argument( '--redo', action='store_true', help='Time chapters again even if --out already has them' )
	parser.add_argument( '--file-prefix', required=True, help='e.g. BSB for BSB_08_Rut_001.mp3' )
	parser.add_argument( '--file-suffix', default='', help='e.g. _H for BSB_08_Rut_001_H.mp3' )
	parser.add_argument( '--books', required=True, help='"all", or comma separated codes, optionally with chapters: Rut,Jhn,Psa:119+120' )
	parser.add_argument( '--out', required=True )
	parser.add_argument( '--model', default='small.en' )
	parser.add_argument( '--verify', type=int, default=0, help='Verse starts to re-check per chapter' )
	parser.add_argument( '--bibles', default='public/bibles' )
	parser.add_argument( '--cache-dir', help='Keep transcripts here, so re-aligning needs no re-transcribing' )
	args = parser.parse_args()

	from faster_whisper import WhisperModel

	model = WhisperModel( args.model, device='cpu', compute_type='int8', cpu_threads=os.cpu_count() )
	bible = json.load( open( os.path.join( args.bibles, args.version + '.json' ), encoding='utf-8' ) )[ 'books' ]
	codes = { code: ( number, name ) for number, ( name, code ) in enumerate( BOOKS, 1 ) }
	os.makedirs( args.out, exist_ok=True )
	report_path = args.report or os.path.join( args.out, 'report.json' )
	os.makedirs( os.path.dirname( os.path.abspath( report_path ) ), exist_ok=True )
	report = json.load( open( report_path ) ) if os.path.exists( report_path ) else []
	random.seed( 1 )
	specs = [ code for _, code in BOOKS ] if args.books == 'all' else args.books.split( ',' )

	for spec in specs:
		code, _, only = spec.partition( ':' )
		number, name = codes[ code ]
		chapters = bible[ name ]
		wanted = [ int( c ) for c in only.split( '+' ) ] if only else range( 1, len( chapters ) + 1 )
		output_path = os.path.join( args.out, code + '.json' )
		timings = json.load( open( output_path ) ) if os.path.exists( output_path ) else []
		timings += [ None ] * ( len( chapters ) - len( timings ) )

		for chapter in wanted:
			if timings[ chapter - 1 ] and not args.redo:
				continue
			filename = f'{args.file_prefix}_{number:02d}_{code}_{chapter:03d}{args.file_suffix}.mp3'
			audio = os.path.join( args.audio_dir, filename )
			downloaded = False
			if not os.path.exists( audio ) and args.audio_url:
				os.makedirs( args.audio_dir, exist_ok=True )
				for attempt in range( 4 ):
					try:
						request = urllib.request.Request(
							args.audio_url + filename, headers={ 'User-Agent': 'sync.bible verse timings (https://sync.bible)' }
						)
						with urllib.request.urlopen( request, timeout=120 ) as response, open( audio + '.part', 'wb' ) as f:
							while chunk := response.read( 1 << 20 ):
								f.write( chunk )
						os.replace( audio + '.part', audio )
						downloaded = True
						break
					except OSError as error:
						print( f'Download failed ({ error }), retrying', flush=True )
						time.sleep( 30 * ( attempt + 1 ) )
				if not downloaded:
					raise SystemExit( f'Could not download { filename }' )
			began = time.time()
			cache = None
			if args.cache_dir:
				os.makedirs( args.cache_dir, exist_ok=True )
				cache = os.path.join( args.cache_dir, os.path.basename( audio ) + '.json' )
			try:
				words, duration = transcribe( model, audio, cache )
			except RuntimeError as error:
				# Leave the chapter untimed (a later run tries it again) rather than stop the job.
				print( error, flush=True )
				if downloaded:
					os.remove( audio )
				continue
			verses = chapters[ chapter - 1 ]
			starts, coverage, estimated, speeds, overall = align_chapter( verses, words, duration )
			pauses = silences( audio )
			if any( estimated ):
				starts, estimated = repair_estimates( model, audio, verses, words, duration, starts, estimated, pauses )
			starts = snap_to_pauses( starts, pauses )
			# Starts just before speech that follows a pause: a good sign the
			# start is at a verse boundary rather than mid-sentence.
			timed_starts = [ s for i, s in enumerate( starts ) if s is not None and verses[ i ] ]
			at_pause = sum( 1 for s in timed_starts if any( s - 0.05 <= end <= s + 0.35 for _, end in pauses ) )
			speeds = reading_speeds( verses, starts, duration )
			timings[ chapter - 1 ] = starts

			flagged = []
			for i, verse in enumerate( verses ):
				if not verse:
					if starts[ i ] is not None:
						flagged.append( { 'verse': i + 1, 'reasons': [ 'not in text, estimated' ] } )
					continue
				reasons = []
				if coverage[ i ] is not None and coverage[ i ] < 0.5:
					reasons.append( 'coverage %.0f%%' % ( coverage[ i ] * 100 ) )
				if estimated[ i ]:
					reasons.append( 'estimated' )
				speed = speeds[ [ j for j, s in enumerate( starts ) if s is not None ].index( i ) ] if starts[ i ] is not None else None
				if speed is not None and not ( 5 <= speed <= 35 ):
					reasons.append( 'speed %.0f chars/s' % speed )
				if reasons:
					flagged.append( { 'verse': i + 1, 'reasons': reasons } )

			checks = []
			candidates = [ i for i, s in enumerate( starts ) if s is not None and verses[ i ] ]
			sample = random.sample( candidates, min( args.verify, len( candidates ) ) )
			if args.verify:
				sample += [ f[ 'verse' ] - 1 for f in flagged if f[ 'verse' ] - 1 in candidates and f[ 'verse' ] - 1 not in sample ]
			for i in sample:
				offset, heard, expected = check_start( model, audio, starts[ i ], verses[ i ] )
				checks.append( { 'verse': i + 1, 'start': starts[ i ], 'expected': expected, 'heard': heard, 'offset': offset } )

			entry = {
				'book': code, 'chapter': chapter, 'duration': round( duration, 1 ),
				'seconds': round( time.time() - began, 1 ), 'verses': sum( 1 for v in verses if v ),
				'timed': sum( 1 for s in starts if s is not None ), 'word_match': round( overall, 3 ),
				'at_pause': round( at_pause / max( len( timed_starts ), 1 ), 3 ),
				'flagged': flagged, 'checks': checks,
			}
			print(
				f"{code} {chapter}: {entry['timed']}/{entry['verses']} verses timed, "
				f"{overall:.0%} of words matched, {entry['at_pause']:.0%} start at a pause, {len( flagged )} flagged, "
				f"{entry['duration']:.0f}s audio in {entry['seconds']:.0f}s",
				flush=True,
			)
			report = [ r for r in report if ( r[ 'book' ], r[ 'chapter' ] ) != ( code, chapter ) ] + [ entry ]
			with open( output_path + '.part', 'w' ) as f:
				json.dump( timings, f, separators=( ',', ':' ) )
			os.replace( output_path + '.part', output_path )
			json.dump( report, open( report_path, 'w' ), indent=1 )
			if downloaded:
				os.remove( audio )


if __name__ == '__main__':
	sys.exit( main() )
