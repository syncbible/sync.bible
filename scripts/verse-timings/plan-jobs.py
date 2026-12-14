"""
Split the recordings in scripts/verse-timings/run.json into GitHub Actions
jobs of whole books with roughly equal numbers of verses, skipping books
already fully timed in public/audio-timings/openbible. Prints the job matrix
as JSON, e.g. {"include": [{"version": "BSB", "folder": "souer", "books": "Gen,Exo", "redo": false}, ...]}.
A recording's optional "redo" (e.g. "Gen:10+25,Num:32") adds jobs that time those chapters again.
"""

import json
import os
import sys

sys.path.insert( 0, os.path.dirname( __file__ ) )
from align import BOOKS  # noqa: E402

run = json.load( open( 'scripts/verse-timings/run.json' ) )
jobs = []
for recording in run[ 'recordings' ]:
	bible = json.load( open( f"public/bibles/{ recording[ 'version' ] }.json", encoding='utf-8' ) )[ 'books' ]
	todo = []
	for name, code in BOOKS:
		path = f"public/audio-timings/openbible/{ recording[ 'folder' ] }/{ code }.json"
		done = json.load( open( path ) ) if os.path.exists( path ) else []
		if len( done ) < len( bible[ name ] ) or any( chapter is None for chapter in done ):
			todo.append( ( code, sum( len( c ) for c in bible[ name ] ) ) )
	# "redo": chapters to time again, e.g. "Gen:10+25,Num:32", in jobs of about 10 chapters.
	if recording.get( 'redo' ):
		chapters = [
			( code, chapter ) for spec in recording[ 'redo' ].split( ',' )
			for code, _, numbers in [ spec.partition( ':' ) ] for chapter in numbers.split( '+' )
		]
		for start in range( 0, len( chapters ), 10 ):
			books = {}
			for code, chapter in chapters[ start:start + 10 ]:
				books.setdefault( code, [] ).append( chapter )
			spec = ','.join( f"{ code }:{ '+'.join( numbers ) }" for code, numbers in books.items() )
			jobs.append( { **{ k: v for k, v in recording.items() if k != 'redo' }, 'books': spec, 'redo': True } )
	total = sum( size for _, size in todo )
	target = total / run.get( 'jobs_per_recording', 16 )
	chunk, size = [], 0
	for code, verses in todo:
		if chunk and size + verses / 2 > target:
			jobs.append( { **{ k: v for k, v in recording.items() if k != 'redo' }, 'books': ','.join( chunk ), 'redo': False } )
			chunk, size = [], 0
		chunk.append( code )
		size += verses
	if chunk:
		jobs.append( { **{ k: v for k, v in recording.items() if k != 'redo' }, 'books': ','.join( chunk ), 'redo': False } )
print( json.dumps( { 'include': jobs } ) )
