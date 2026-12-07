// External
import React, { useRef } from 'react';
import classnames from 'classnames';
import { useDispatch, useSelector } from 'react-redux';
import stripPointing from '../../lib/strip-pointing.js';
import PropTypes from 'prop-types';

// Internal
import Collapsible from '../collapsible';
import { getHighlight } from '../strongs-color.js';
import styles from './styles.module.scss';
import WordBlockDetails from './word-block-details';
import {
	goToWordAction,
	removeFromList,
	toggleListItemVisible,
} from '../../actions';
import { useScrollIntoView } from '../../hooks/use-scroll-into-view';
import { useTranslate } from '../../lib/i18n';
import { getWords, isWordReference } from '../../lib/reference';
import { useDataFiles } from '../../hooks/use-data-files';

const wordListTitles = {
	replace: 'Show all uses in the main panel',
	add: 'Add to the word list in the main panel',
	remove: 'Remove from the word list in the main panel',
};

const getWordListMode = ( reference, lemma ) => {
	if ( ! isWordReference( reference ) ) {
		return 'replace';
	}

	// Removing a list's last word leaves its column empty.
	return getWords( reference.word ).includes( lemma ) ? 'remove' : 'add';
};

const WordBlock = ( props ) => {
	const { data, visible, highlight, setFocus, word } = props;
	const { clickedWord, morphology, lemma, version } = data;
	const t = useTranslate();
	useDataFiles( [ 'strongsDictionary' ] );
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);
	const strongsDictionaryWithFamilies = useSelector(
		( state ) => state.data.strongsDictionaryWithFamilies
	);
	const wordBlockRef = useRef( null );
	const collapsibleRef = useRef( null );

	// Scroll into view when this item becomes visible (newly added)
	useScrollIntoView( collapsibleRef, visible );

	const getSearchParameters = () => {
		return {
			clusivity: 'exclusive',
			version: version,
			lemma,
			range: 'verse',
			clickedWord,
		};
	};

	const getClassName = ( rootNumber ) => {
		return classnames( rootNumber, styles.wordTree, styles.wordListHeader );
	};

	const termTitle = ( { clusivity, version, lemma, range, clickedWord } ) => {
		return (
			t( 'strongs number' ) +
			': ' +
			lemma +
			'\n' +
			t( 'version' ) +
			': ' +
			version +
			'\n' +
			t( 'clusivity' ) +
			': ' +
			clusivity +
			'\n' +
			t( 'range' ) +
			': ' +
			range +
			'\n' +
			t( 'clicked word' ) +
			': ' +
			clickedWord
		);
	};

	const wordDetail = strongsDictionary && strongsDictionary[ lemma ];

	// What the word list icon does, given what the main panel shows.
	const wordListMode = useSelector( ( state ) =>
		getWordListMode(
			state.settings.inSync
				? state.reference[ 0 ]
				: state.reference[ state.settings.targetColumn ],
			lemma
		)
	);

	const dispatch = useDispatch();

	const header = (
		<span>
			<span className={ styles.strongsNumberTitle }>{ lemma }</span>
			{ wordDetail && stripPointing( wordDetail.lemma ) }
		</span>
	);

	const handlePointerOver = ( event ) => {
		// Only isolate on mouse/pen, not touch
		if ( event.pointerType !== 'touch' ) {
			setFocus( lemma );
		}
	};

	const handlePointerOut = ( event ) => {
		// Only un-isolate on mouse/pen, not touch
		if ( event.pointerType !== 'touch' ) {
			setFocus( null );
		}
	};

	return (
		<Collapsible
			ref={ collapsibleRef }
			title={ termTitle( getSearchParameters() ) }
			header={ header }
			open={ visible }
			onToggle={ () => dispatch( toggleListItemVisible( props ) ) }
			className={ getClassName( lemma ) }
			textToCopy={ wordBlockRef }
			onRemove={ () => {
				setFocus( null );
				dispatch( removeFromList( props ) );
			} }
			onShowWordList={ () =>
				dispatch( goToWordAction( lemma, undefined, wordListMode ) )
			}
			showWordListTitle={ t( wordListTitles[ wordListMode ] ) }
			wordListMode={ wordListMode }
			onPointerOver={ handlePointerOver }
			onPointerOut={ handlePointerOut }
		>
			{ highlight && (
				<style>
					{ getHighlight( lemma, strongsDictionaryWithFamilies ) }
				</style>
			) }
			<div ref={ wordBlockRef }>
				<div className={ styles.wordBlock }>
					<WordBlockDetails
						word={ word }
						morphologyProp={ morphology }
						strongsNumber={ lemma }
						version={ version }
						resultsFromProps={ props.results }
						current={ props.current }
						id={ props.id }
						loading={ props.loading }
						data={ props.data }
					/>
				</div>
			</div>
		</Collapsible>
	);
};

WordBlock.propTypes = {
	data: PropTypes.object.isRequired,
	visible: PropTypes.bool,
	highlight: PropTypes.bool,
	setFocus: PropTypes.func,
	word: PropTypes.object,
	results: PropTypes.array,
	current: PropTypes.bool,
	id: PropTypes.string,
	loading: PropTypes.bool,
};

export default React.memo( WordBlock );
