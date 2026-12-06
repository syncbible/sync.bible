// External
import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import classnames from 'classnames';
import PropTypes from 'prop-types';

// Internal
import { goToReferenceAction } from '../../actions';
import { buildWordTree } from '../../lib/word-tree';
import stripPointing from '../../lib/strip-pointing.js';
import { useTranslate } from '../../lib/i18n';
import bible from '../../data/bible.js';
import ReferenceText from '../reference-text';
import styles from './styles.module.scss';

// How many branches to show under a node before "show more".
const BRANCH_LIMIT = 12;
// How many references to list next to a leaf.
const REFERENCE_LIMIT = 5;

const fontSize = ( count, total ) =>
	( 0.8 + 0.6 * Math.sqrt( count / Math.max( total, 1 ) ) ).toFixed( 2 ) +
	'rem';

const ReferenceLinks = ( { references } ) => {
	const dispatch = useDispatch();
	const t = useTranslate();
	const [ showAll, setShowAll ] = useState( false );
	const shown = showAll ? references : references.slice( 0, REFERENCE_LIMIT );

	return (
		<span className={ styles.references }>
			{ shown.map( ( reference, index ) => (
				<a
					key={ index }
					href="#"
					onClick={ ( event ) => {
						event.preventDefault();
						event.stopPropagation();
						dispatch( goToReferenceAction( { ...reference } ) );
					} }
				>
					<ReferenceText reference={ reference } />
				</a>
			) ) }
			{ references.length > shown.length && (
				<button
					type="button"
					className={ styles.more }
					onClick={ () => setShowAll( true ) }
				>
					{ t( '+{count} more', {
						count: references.length - shown.length,
					} ) }
				</button>
			) }
		</span>
	);
};

ReferenceLinks.propTypes = {
	references: PropTypes.array.isRequired,
};

const Branch = ( { node, total, depth, before } ) => {
	const t = useTranslate();
	// Start with the first couple of levels open, so big trees stay readable.
	const [ open, setOpen ] = useState( depth < 2 );
	const [ showAll, setShowAll ] = useState( false );
	const hasChildren = node.children.length > 0;
	const children = showAll
		? node.children
		: node.children.slice( 0, BRANCH_LIMIT );
	const hidden = node.children.length - children.length;

	const label = (
		<span
			className={ classnames( styles.label, {
				[ styles.toggle ]: hasChildren,
				[ styles.closed ]: hasChildren && ! open,
			} ) }
			style={ { fontSize: fontSize( node.count, total ) } }
			onClick={ hasChildren ? () => setOpen( ! open ) : undefined }
			title={
				hasChildren
					? t( '{count} uses – click to fold', {
							count: node.count,
					  } )
					: undefined
			}
		>
			{ before && depth > 0 ? node.text + ' …' : node.text }
			{ hasChildren && (
				<span className={ styles.count }>{ node.count }</span>
			) }
		</span>
	);

	return (
		<div className={ styles.branch }>
			<div className={ styles.node }>
				{ label }
				{ node.ends.length > 0 && (
					<ReferenceLinks references={ node.ends } />
				) }
			</div>
			{ hasChildren && open && (
				<div className={ styles.children }>
					{ children.map( ( child, index ) => (
						<Branch
							key={ child.text + index }
							node={ child }
							total={ total }
							depth={ depth + 1 }
							before={ before }
						/>
					) ) }
					{ hidden > 0 && (
						<div className={ styles.branch }>
							<div className={ styles.node }>
								<button
									type="button"
									className={ styles.more }
									onClick={ () => setShowAll( true ) }
								>
									{ t( '+{count} more', { count: hidden } ) }
								</button>
							</div>
						</div>
					) }
				</div>
			) }
		</div>
	);
};

Branch.propTypes = {
	node: PropTypes.object.isRequired,
	total: PropTypes.number.isRequired,
	depth: PropTypes.number.isRequired,
	before: PropTypes.bool,
};

/**
 * Shows every use of a word as a branching tree of the words that follow (or
 * come before) it, so that repeated phrases stand out.
 */
export default function WordTree( { strongsNumber, version, results } ) {
	const t = useTranslate();
	const [ direction, setDirection ] = useState( 'after' );
	const versionData = useSelector( ( state ) => state.data[ version ] );
	const strongsDictionary = useSelector(
		( state ) => state.data.strongsDictionary
	);

	const tree = useMemo(
		() => buildWordTree( results, versionData, strongsNumber, direction ),
		[ results, versionData, strongsNumber, direction ]
	);

	const wordDetail = strongsDictionary && strongsDictionary[ strongsNumber ];
	const rootLabel = wordDetail
		? stripPointing( wordDetail.lemma )
		: strongsNumber;

	if ( ! tree.count ) {
		return <p>{ t( 'No uses found in {version}.', { version } ) }</p>;
	}

	const rtl = bible.isRtlVersion( version );

	return (
		<div className={ styles.wordTree }>
			<div className={ styles.direction } role="group">
				{ [
					[ 'before', t( 'Words before' ) ],
					[ 'after', t( 'Words after' ) ],
				].map( ( [ value, text ] ) => (
					<button
						key={ value }
						type="button"
						aria-pressed={ direction === value }
						className={ classnames( {
							[ styles.active ]: direction === value,
						} ) }
						onClick={ () => setDirection( value ) }
					>
						{ text }
					</button>
				) ) }
			</div>
			<div className={ styles.scroller }>
				<div className={ styles.tree } dir={ rtl ? 'rtl' : 'ltr' }>
					<div className={ styles.branch }>
						<div className={ styles.node }>
							<span
								className={ classnames(
									styles.label,
									styles.root
								) }
								title={ strongsNumber }
							>
								{ rootLabel }
								<span className={ styles.count }>
									{ tree.count }
								</span>
							</span>
						</div>
						<div className={ styles.children }>
							{ tree.children.map( ( child, index ) => (
								<Branch
									key={ child.text + index }
									node={ child }
									total={ tree.count }
									depth={ 0 }
									before={ direction === 'before' }
								/>
							) ) }
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

WordTree.propTypes = {
	strongsNumber: PropTypes.string.isRequired,
	version: PropTypes.string.isRequired,
	results: PropTypes.array,
};
