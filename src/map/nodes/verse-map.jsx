// External
import memoize from 'lodash/memoize.js';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useRef, useState } from 'react';

// Internal
import {
	getBookSpans,
	getNearby,
	getReferenceAt,
} from '../lib/cross-reference-map.js';
import { getReferencePosition } from '../../lib/cross-references.js';
import { FIRST_VERSES } from '../lib/map-address.js';
import {
	getMoreLimit,
	getWordVerses,
	groupVerseMap,
} from '../lib/verse-map.js';
import { isRareWord } from '../lib/shared-words.js';
import { getVerseEnglish } from '../lib/verse-english.js';
import { isStrongs } from '../../lib/word.js';
import { buildMap, changeMap } from './build-map.js';
import FlatMap from './flat-map';
import Map3d from './map-3d';
import MapNode from './map-node';
import styles from './styles.module.scss';

/** The open verses and words, as nodes joined by lines. */
// Where a verse is in the Bible and its book, to find passages.
const BOOKS = getBookSpans();
const places = {
	getPosition: getReferencePosition,
	getReference: getReferenceAt,
	getBook: ( position ) =>
		BOOKS.find( ( { start, end } ) => position >= start && position < end ),
};

export default function VerseMap( {
	data,
	opened,
	hasUnknown,
	latest,
	showing,
	is3d,
	context,
	uses,
	getColor,
	onChange,
} ) {
	// The map since it was changed, or null if it hasn't been: { opened, nodes,
	// edges, from, latest, openedFrom }, where opened is as getVerseMap takes
	// it, from is the id of the node that was opened or closed, latest is the id
	// of the node to go to, and openedFrom is the list it was made from.
	const [ view, setView ] = useState( null );
	// The flat map, when it's showing.
	const flatRef = useRef( null );

	const source = useMemo(
		() => ( {
			usualEnglish: data.usualEnglish,
			getEnglish: ( { book: name, chapter: c, verse: v } ) =>
				getVerseEnglish( data.kjv[ name ]?.[ c - 1 ]?.[ v - 1 ] ),
			getVerse: ( { book: name, chapter: c, verse: v } ) =>
				data.text[ name ]?.[ c - 1 ]?.[ v - 1 ],
			getVerses: memoize( ( strongs ) =>
				getWordVerses( data.text, strongs )
			),
			getNearby: ( reference ) => getNearby( reference, context ),
			isRare: ( strongs ) => isRareWord( data.text, strongs, uses ),
			// Each passage's verses as one node.
			getPassages: ( map ) => groupVerseMap( map, context, places ),
		} ),
		[ data, context, uses ]
	);

	// Leave out numbers that aren't used, as there'd be nothing to show.
	const getKnown = ( list ) =>
		list.filter(
			( { id } ) => ! isStrongs( id ) || source.getVerses( id ).length
		);
	// Only what was open when it was first shown: after that, it's changed.
	const start = useMemo(
		() => ( {
			...buildMap( getKnown( opened ), source ),
			openedFrom: opened,
		} ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ source ]
	);
	const current = view || start;
	const isEmpty = ! current.nodes.length;

	const changeView = ( newView ) => {
		flatRef.current?.beforeChange();
		setView( newView );
	};

	// Something was opened or closed, here, in the header, or by Back.
	useEffect( () => {
		if ( current.openedFrom !== opened ) {
			changeView( {
				...changeMap( getKnown( opened ), current, source ),
				latest,
				openedFrom: opened,
			} );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ opened ] );

	// A slider was moved, which can change every line.
	const shownSource = useRef( source );
	useEffect( () => {
		if ( shownSource.current !== source ) {
			shownSource.current = source;
			// Already worked out for this source.
			changeView( { ...start, latest: null } );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ source ] );

	// A pill in the header was clicked.
	useEffect( () => {
		if ( showing ) {
			changeView( { ...current, latest: showing.id } );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ showing ] );

	const onMore = ( { id, left } ) =>
		onChange(
			opened.map( ( item ) =>
				item.id === id
					? {
							...item,
							limit: getMoreLimit( {
								limit: item.limit,
								left,
								total: source.getVerses( id ).length,
							} ),
					  }
					: item
			),
			id
		);

	// Words and verses that aren't open in the header are kept as they were.
	const onClickNode = ( { id, isOpen } ) => {
		if ( isOpen ) {
			onChange( opened.filter( ( item ) => item.id !== id ) );
		} else {
			onChange( [ ...opened, { id, limit: FIRST_VERSES } ], id );
		}
	};

	if ( isEmpty ) {
		return (
			<p className={ styles.message } role="status">
				{ ! view && ( opened.length || hasUnknown )
					? "There's no such verse or word. Add one above."
					: 'Nothing is open. Add a verse or word above.' }
			</p>
		);
	}

	const renderNode = ( node ) => (
		<MapNode
			key={ node.id }
			node={ node }
			entry={ data.dictionary[ node.strongs ] }
			getColor={ getColor }
			onClick={ () => onClickNode( node ) }
			onMore={ () => onMore( node ) }
		/>
	);

	return is3d ? (
		<Map3d
			map={ current }
			getColor={ getColor }
			renderNode={ renderNode }
		/>
	) : (
		<FlatMap
			ref={ flatRef }
			map={ current }
			getColor={ getColor }
			renderNode={ renderNode }
			onMove={ ( nodes ) =>
				changeView( {
					...current,
					nodes,
					from: null,
					latest: null,
				} )
			}
		/>
	);
}

VerseMap.propTypes = {
	// { text, dictionary, kjv, usualEnglish }.
	data: PropTypes.object.isRequired,
	// What's open on the page, as readOpened gives it.
	opened: PropTypes.array.isRequired,
	// Whether the address had something that isn't a verse or word.
	hasUnknown: PropTypes.bool.isRequired,
	// The id of what was just opened, to scroll to.
	latest: PropTypes.string,
	// { id }, a new object each time something is to be scrolled to.
	showing: PropTypes.object,
	is3d: PropTypes.bool.isRequired,
	// How many verses either side of a verse count as near it.
	context: PropTypes.number.isRequired,
	// How many verses an open verse's words can be in to be shown.
	uses: PropTypes.number.isRequired,
	// A word's colour, as in the app.
	getColor: PropTypes.func.isRequired,
	// Called with what's open and the id of what to scroll to.
	onChange: PropTypes.func.isRequired,
};
