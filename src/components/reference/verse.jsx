// External
import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { mapVersionToData } from '../../lib/reference';

import Word from './word';
import styles from './styles.module.scss';
import { useTranslate } from '../../lib/i18n';
import { stripTags } from '../../lib/strip-tags';

const LOADING = 'loading';
const NOT_AVAILABLE = 'notAvailable';
const NOT_FOUND = 'notFound';

function hasKeys( object ) {
	for ( const key in object ) {
		return true;
	}
	return false;
}

// Returns the chapter's data, or a status string if it can't be shown yet.
function getChapterStatus( versionData, book, chapter, language ) {
	if ( ! versionData || ! hasKeys( versionData ) ) {
		return LOADING;
	}
	if ( ! versionData[ book ] ) {
		return language === 'LC' ? NOT_FOUND : NOT_AVAILABLE;
	}
	return versionData[ book ][ chapter ] || NOT_FOUND;
}

const Verse = ( { reference, version } ) => {
	const { book, chapter, verse } = reference;
	const t = useTranslate();

	const language = useMemo(
		() => mapVersionToData( book, version ),
		[ book, version ]
	);

	// Subscribe only to the data this verse shows, so that loading other data
	// (another Bible, cross references, the dictionary...) doesn't re-render
	// every verse on the page.
	const chapterData = useSelector( ( state ) =>
		getChapterStatus( state.data[ language ], book, chapter, language )
	);
	const lcData = useSelector( ( state ) =>
		version === 'LC' ? state.data.LC : undefined
	);
	const farsiTranslations = useSelector( ( state ) =>
		version === 'NMV_strongs' ? state.data.farsiTranslations : undefined
	);
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);
	let prevWord = null;
	let words = null;

	const placeholder = ( key ) => {
		return (
			<div className={ styles.verseWrapper } key={ key }>
				<span className={ styles.placeholder }>&nbsp;Loading</span>
				<span
					className={ styles.placeholder }
					style={ { width: Math.random() * 100 + '%' } }
				>
					&nbsp;
				</span>
			</div>
		);
	};

	const notAvailable = ( key ) => {
		return (
			<div className={ styles.verseWrapper } key={ key }>
				{ t( 'Book not available' ) }
			</div>
		);
	};

	if ( chapterData === LOADING ) {
		return placeholder( verse );
	}

	if ( chapterData === NOT_AVAILABLE ) {
		return notAvailable( verse );
	}

	if ( chapterData === NOT_FOUND ) {
		return null;
	}

	const verseData = chapterData[ verse ];
	if ( verseData && verseData.map ) {
		words = verseData.map( ( word, index ) => {
			const wordComponentInstance = (
				<Word
					word={ word }
					index={ index }
					key={ index }
					version={ version }
					prevWord={ prevWord }
					reference={ reference }
					lcData={ lcData }
					farsiTranslations={ farsiTranslations }
					strongsObjectWithFamilies={ strongsObjectWithFamilies }
				/>
			);
			prevWord = word;
			return wordComponentInstance;
		} );
	} else if ( verseData ) {
		words = stripTags( verseData ); // to strip tags like <FI>
	}

	return words;
};

Verse.propTypes = {
	reference: PropTypes.shape( {
		book: PropTypes.string.isRequired,
		chapter: PropTypes.number.isRequired,
		verse: PropTypes.number.isRequired,
	} ).isRequired,
	version: PropTypes.string.isRequired,
};

// Note: We don't need to check data in comparison because useSelector
// will re-render when this verse's chapter or lookup data changes.
// Custom comparison function for better memoization
const arePropsEqual = ( prevProps, nextProps ) => {
	return (
		prevProps.reference.book === nextProps.reference.book &&
		prevProps.reference.chapter === nextProps.reference.chapter &&
		prevProps.reference.verse === nextProps.reference.verse &&
		prevProps.version === nextProps.version
	);
};

export default React.memo( Verse, arePropsEqual );
