// External
import React, { useMemo, useCallback } from 'react';
import classnames from 'classnames';
import { useDispatch } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { activateSearchSelect, selectWord, updateData } from '../../actions';
import { getFamily, WORD_LABELS } from '../../lib/word';
import morphology from '../../lib/morphology';

const WordSingleComponent = ( props ) => {
	// wordText is the word to display, usually the same as word unless this is LC.
	const {
		lemma,
		morph,
		version,
		word,
		wordText,
		reference,
		index,
		farsiTranslations,
		literalConsistentTranslation,
		strongsObjectWithFamilies,
	} = props;
	const lemmaArray = useMemo(
		() => ( lemma ? lemma.split( /[&\s]/ ) : [] ),
		[ lemma ]
	);

	const dispatch = useDispatch();

	const clearHighlightWord = useCallback( () => {
		window.updateAppComponent( 'highlightedWord', '' );
	}, [] );

	const parseTranslations = useCallback( ( farsiTranslations ) => {
		return (
			farsiTranslations.translations &&
			Object.keys( farsiTranslations.translations ).map(
				( translation ) => {
					return farsiTranslations.translations[ translation ]?.join(
						', '
					);
				}
			)
		);
	}, [] );

	// Build the tooltip when the word is hovered, rather than for every word
	// on the page up front (it parses the morphology, which adds up across
	// thousands of words).
	const highlightWord = useCallback(
		( event ) => {
			window.updateAppComponent( 'highlightedWord', lemmaArray );

			let text = '';

			if ( lemmaArray.length > 0 ) {
				text += lemmaArray
					.map( ( oneLemma ) => {
						let extraTitleText = oneLemma;
						if ( morph ) {
							extraTitleText += '  |  ' + morph;

							const morphDesc = morphology(
								morph,
								'noLinks',
								oneLemma
							);
							if ( morphDesc ) {
								extraTitleText += '  |  ' + morphDesc;
							}
						}
						return extraTitleText;
					} )
					.join( ', ' );
			}

			// Check the translations have loaded.
			if (
				version === 'NMV_strongs' &&
				farsiTranslations &&
				farsiTranslations[ word ]
			) {
				text += '  |  ' + farsiTranslations[ word ].translation;

				const listOfTranslations = parseTranslations(
					farsiTranslations[ word ]
				);
				if ( listOfTranslations.length > 0 ) {
					text += '  |  ' + listOfTranslations;
				}
			}

			event.currentTarget.title = text;
		},
		[
			lemmaArray,
			morph,
			version,
			word,
			farsiTranslations,
			parseTranslations,
		]
	);

	// Memoize expensive className computation
	const className = useMemo( () => {
		// Do this first for speed.
		if (
			lemmaArray.length > 0 &&
			lemmaArray.every( ( label ) => WORD_LABELS.includes( label ) )
		) {
			return classnames( 'single', lemmaArray );
		}

		let family = null;
		if ( lemmaArray.length > 0 ) {
			family = lemmaArray.map(
				( oneLemma ) =>
					getFamily( oneLemma, strongsObjectWithFamilies ) + '-family'
			);
		}

		return classnames( 'single', lemmaArray, family );
	}, [ lemmaArray, strongsObjectWithFamilies ] );

	const handleClick = useCallback(
		( event ) => {
			if ( event.altKey || event.ctrlKey || event.metaKey ) {
				// Update the literal consistent translation.
				if ( version === 'LC' ) {
					const translation = window.prompt(
						word + ' ' + lemma + ' ' + morph,
						literalConsistentTranslation
					);
					dispatch(
						updateData( {
							version: 'LC',
							word,
							lemma,
							morph,
							translation,
						} )
					);
				}

				// Update the farsi strongs translation.
				if ( version === 'NMV_strongs' ) {
					dispatch( activateSearchSelect( { ...reference, index } ) );
				}
			} else {
				dispatch( selectWord( props ) );
			}
		},
		[
			version,
			word,
			lemma,
			morph,
			literalConsistentTranslation,
			reference,
			index,
			props,
			dispatch,
		]
	);

	return (
		<span
			className={ className }
			onMouseOver={ highlightWord }
			onMouseOut={ clearHighlightWord }
			onFocus={ highlightWord }
			onBlur={ clearHighlightWord }
			onClick={ handleClick }
			key={ lemma }
		>
			{ wordText }
		</span>
	);
};

WordSingleComponent.propTypes = {
	lemma: PropTypes.string,
	morph: PropTypes.string,
	version: PropTypes.string.isRequired,
	word: PropTypes.string,
	wordText: PropTypes.string,
	reference: PropTypes.shape( {
		book: PropTypes.string.isRequired,
		chapter: PropTypes.number.isRequired,
		verse: PropTypes.number.isRequired,
	} ).isRequired,
	index: PropTypes.number.isRequired,
	farsiTranslations: PropTypes.object,
	literalConsistentTranslation: PropTypes.string,
	strongsObjectWithFamilies: PropTypes.object,
};

// Custom comparison function for better memoization
const arePropsEqual = ( prevProps, nextProps ) => {
	// Only re-render if these specific props change
	return (
		prevProps.lemma === nextProps.lemma &&
		prevProps.morph === nextProps.morph &&
		prevProps.word === nextProps.word &&
		prevProps.wordText === nextProps.wordText &&
		prevProps.version === nextProps.version &&
		prevProps.literalConsistentTranslation ===
			nextProps.literalConsistentTranslation &&
		prevProps.reference.book === nextProps.reference.book &&
		prevProps.reference.chapter === nextProps.reference.chapter &&
		prevProps.reference.verse === nextProps.reference.verse &&
		prevProps.farsiTranslations === nextProps.farsiTranslations && // Check for Farsi updates
		prevProps.strongsObjectWithFamilies ===
			nextProps.strongsObjectWithFamilies // Check for Strongs updates
	);
};

export default React.memo( WordSingleComponent, arePropsEqual );
