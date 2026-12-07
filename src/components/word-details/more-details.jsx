// External
import map from 'lodash/map';
import React from 'react';
import { useSelector } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import KJVDef from './kjv-def';
import morphology from '../../lib/morphology';
import stripPointing from '../../lib/strip-pointing.js';
import { getFamily, getLinkedWords } from '../../lib/word';
import WordBlockLink from './word-block-link';
import { useTranslate } from '../../lib/i18n';

const MoreDetails = ( { morphologyProp, strongsNumber, version } ) => {
	const t = useTranslate();
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);
	const strongsWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	const getBranchesData = () => {
		return (
			strongsWithFamilies &&
			map(
				strongsWithFamilies,
				( strongsObjectData, strongsObjectNumber ) => {
					if (
						strongsObjectData.roots &&
						strongsObjectData.roots.indexOf( strongsNumber ) > -1
					) {
						return (
							<WordBlockLink
								key={ strongsObjectNumber }
								strongsNumber={ strongsObjectNumber }
								version={ version }
							/>
						);
					}
				}
			).filter( ( branches ) => branches )
		);
	};

	const getBranches = () => {
		const branchesData = getBranchesData();
		if ( branchesData && branchesData.length > 0 ) {
			return branchesData;
		}

		return t( 'None' );
	};

	const getRoots = () => {
		if ( ! strongsWithFamilies || ! strongsWithFamilies[ strongsNumber ] ) {
			return;
		}

		const rootsData = strongsWithFamilies[ strongsNumber ].roots;
		if ( rootsData ) {
			return rootsData.map( ( rootNumber, index ) => {
				return (
					<WordBlockLink
						key={ index }
						strongsNumber={ rootNumber }
						version={ version }
					/>
				);
			} );
		}

		return t( 'None' );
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
				{ getRoots() }
			</div>
			<div>
				<strong>{ t( 'Branches:' ) } </strong>
				{ getBranches() }
			</div>
			{ getLinked( 'compare', t( 'Compare:' ) ) }
			{ getLinked( 'akin', t( 'Akin to:' ) ) }
			{ getLinked( 'related', t( 'Related:' ) ) }
			<div>
				<strong>{ t( 'Family:' ) } </strong>
				{ getFamily( strongsNumber, strongsWithFamilies ) }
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
