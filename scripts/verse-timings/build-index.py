"""
Write public/audio-timings/openbible/index.json, listing the books that have
verse timings for each recording folder, e.g. { "souer": [ "Gen", ... ] }.
The app only fetches timings for books listed here. Run it after align.py.

    python3 scripts/verse-timings/build-index.py [public/audio-timings/openbible]
"""

import json
import os
import sys

root = sys.argv[ 1 ] if len( sys.argv ) > 1 else 'public/audio-timings/openbible'
index = {}
for folder in sorted( os.listdir( root ) ):
	path = os.path.join( root, folder )
	if os.path.isdir( path ):
		index[ folder ] = sorted(
			name[ :-5 ] for name in os.listdir( path ) if name.endswith( '.json' ) and name != 'report.json'
		)
with open( os.path.join( root, 'index.json' ), 'w' ) as f:
	json.dump( index, f, separators=( ',', ':' ) )
print( { folder: len( books ) for folder, books in index.items() } )
