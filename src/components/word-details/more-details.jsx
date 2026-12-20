// External
import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import KJVDef from './kjv-def';
import morphology from '../../lib/morphology';
import stripPointing from '../../lib/strip-pointing.js';
import { getFamily, getLinkedWords } from '../../lib/word';
import { getWordMapAddress } from '../../lib/cross-reference-map-address';
import WordBlockLink from './word-block-link';
import { useTranslate } from '../../lib/i18n';
import { selectWord } from '../../actions';
import activateOnKey from '../../lib/activate-on-key';
import DocsAddOnSvg from '../svg/docs-add-on';
import styles from './styles.module.scss';

const MoreDetails = ( { morphologyProp, strongsNumber, version } ) => {
	const t = useTranslate();
	const dispatch = useDispatch();
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);
	const strongsWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	const branchNumbers = strongsWithFamilies
		? Object.keys( strongsWithFamilies ).filter( ( strongsObjectNumber ) =>
				strongsWithFamilies[ strongsObjectNumber ].roots?.includes(
					strongsNumber
				)
		  )
		: [];
	const rootNumbers = strongsWithFamilies?.[ strongsNumber ]?.roots || [];

	// Adds every one of these words to the words tray.
	const addAll = ( numbers ) => {
		dispatch( selectWord( { lemma: numbers.join( ' ' ), version } ) );
	};

	const getWordLinks = ( numbers ) => {
		if ( ! numbers.length ) {
			return t( 'None' );
		}

		return (
			<>
				{ numbers.map( ( number ) => (
					<WordBlockLink
						key={ number }
						strongsNumber={ number }
						version={ version }
					/>
				) ) }
				{ numbers.length > 1 && (
					<a
						className={ styles.addAll }
						onClick={ () => addAll( numbers ) }
						title={ t( 'Add all' ) }
						aria-label={ t( 'Add all' ) }
						role="button"
						tabIndex={ 0 }
						onKeyDown={ activateOnKey( () => addAll( numbers ) ) }
					>
						<DocsAddOnSvg />
					</a>
				) }
			</>
		);
	};

	// Compared, akin and other linked words, both ways. A line only shows
	// when the word has some.
	const getLinked = ( key, label ) => {
		const linked = getLinkedWords(
			strongsNumber,
			strongsWithFamilies,
			key
		);
		if ( ! linked.length ) {
			return null;
		}
		return (
			<div>
				<strong>{ label } </strong>
				{ linked.map( ( linkedNumber ) => (
					<WordBlockLink
						key={ linkedNumber }
						strongsNumber={ linkedNumber }
						version={ version }
					/>
				) ) }
			</div>
		);
	};

	const getMorphology = () => {
		return (
			morphologyProp &&
			morphologyProp.split( ' ' ).map( ( morph, index ) => {
				return (
					( index !== 0 ? ' - ' : '' ) +
					morphology( morph, 'noLinks', strongsNumber )
				);
			} )
		);
	};

	const wordDetail = strongsDictionary && strongsDictionary[ strongsNumber ];
	const getKJVDefinitions = () => {
		return (
			wordDetail &&
			wordDetail.kjv_def &&
			wordDetail.kjv_def.split( ',' ).map( ( word, index ) => {
				const wordString = word.trim().replace( /\./g, '' );

				return (
					<span key={ index }>
						{ index === 0 ? '' : ', ' }
						<KJVDef
							word={ wordString }
							strongsNumber={ strongsNumber }
						/>
					</span>
				);
			} )
		);
	};

	return (
		<>
			{ strongsNumber } |{ ' ' }
			{ wordDetail && stripPointing( wordDetail.lemma ) }
			{ wordDetail && wordDetail.xlit ? ' | ' + wordDetail.xlit : null }
			{ wordDetail && wordDetail.translit
				? ' | ' + wordDetail.translit
				: null }
			{ wordDetail && wordDetail.pronounciation
				? ' | ' + wordDetail.pronounciation
				: null }
			<br />
			<div>
				<strong>{ t( 'Roots:' ) } </strong>
				{ strongsWithFamilies && getWordLinks( rootNumbers ) }
			</div>
			<div>
				<strong>{ t( 'Branches:' ) } </strong>
				{ strongsWithFamilies && getWordLinks( branchNumbers ) }
			</div>
			{ getLinked( 'compare', t( 'Compare:' ) ) }
			{ getLinked( 'akin', t( 'Akin to:' ) ) }
			{ getLinked( 'related', t( 'Related:' ) ) }
			<div>
				<strong>{ t( 'Family:' ) } </strong>
				{ getFamily( strongsNumber, strongsWithFamilies ) }
			</div>
			<div>
				<a
					className={ styles.wordTreeLink }
					href={ `wordtree/?strongs=${ strongsNumber }` }
					target="_blank"
					rel="noreferrer"
				>
					{ t( 'Word tree' ) }
				</a>
			</div>
			<div>
				<a
					className={ styles.wordTreeLink }
					href={ getWordMapAddress( strongsNumber ) }
					target="_blank"
					rel="noreferrer"
				>
					{ t( 'Map of its verses' ) }
				</a>
			</div>
			<br />
			<div>
				<strong>{ t( 'Morphology' ) }</strong>
				<br />
				{ morphologyProp } - { morphologyProp && getMorphology() }
				<br />
				<br />
				<strong>{ t( 'KJV translations' ) }</strong>
				<br />
				{ getKJVDefinitions( strongsNumber ) }
				<br />
				<br />
				<strong>{ t( "Strong's Derivation" ) }</strong>
				<br />
				{ wordDetail && wordDetail.derivation }
				<br />
			</div>
		</>
	);
};

MoreDetails.propTypes = {
	morphologyProp: PropTypes.string,
	strongsNumber: PropTypes.string.isRequired,
	version: PropTypes.string.isRequired,
};

export default React.memo( MoreDetails );
