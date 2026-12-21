// External
import PropTypes from 'prop-types';

// Internal
import RemoveSvg from '../svg/remove';
import BookSvg from '../svg/book';
import AddSvg from '../svg/add';
import MinusSvg from '../svg/minus';
import CopyToClipboard from '../copy-to-clipboard';
import ReferenceLink from '../reference-link';
import activateOnKey from '../../lib/activate-on-key';
import { useTranslate } from '../../lib/i18n';
import styles from './styles.module.scss';

/** Header component for word blocks with optional copy and remove actions */
export default function WordBlockHeader( {
	children,
	className,
	textToCopy,
	onRemove,
	reference,
	onShowWordList,
	showWordListTitle,
	wordListMode,
	buttons,
	onToggle,
	open,
} ) {
	const t = useTranslate();

	return (
		<div className={ className }>
			{ onToggle ? (
				// Clicks are handled by the whole header.
				<span
					role="button"
					tabIndex={ 0 }
					aria-expanded={ !! open }
					onKeyDown={ activateOnKey( () => onToggle() ) }
				>
					{ children }
				</span>
			) : (
				children
			) }
			<span className={ styles.buttons }>
				{ buttons }
				{ reference && (
					<ReferenceLink reference={ reference } isIcon={ true } />
				) }
				{ onShowWordList && (
					<a
						title={ showWordListTitle }
						onClick={ ( event ) => {
							event.stopPropagation();
							onShowWordList();
						} }
						onKeyDown={ activateOnKey( () => onShowWordList() ) }
						role="button"
						tabIndex={ 0 }
					>
						{ wordListMode === 'add' && <AddSvg /> }
						{ wordListMode === 'remove' && <MinusSvg /> }
						{ wordListMode === 'replace' && <BookSvg /> }
					</a>
				) }
				{ textToCopy && <CopyToClipboard textToCopy={ textToCopy } /> }
				{ onRemove && (
					<a
						onClick={ ( event ) => {
							event.stopPropagation();
							onRemove();
						} }
						onKeyDown={ activateOnKey( () => onRemove() ) }
						role="button"
						tabIndex={ 0 }
						aria-label={ t( 'Remove' ) }
					>
						<RemoveSvg />
					</a>
				) }
			</span>
		</div>
	);
}

WordBlockHeader.propTypes = {
	children: PropTypes.node,
	className: PropTypes.string,
	textToCopy: PropTypes.oneOfType( [ PropTypes.string, PropTypes.object ] ),
	onRemove: PropTypes.func,
	reference: PropTypes.object,
	onShowWordList: PropTypes.func,
	showWordListTitle: PropTypes.string,
	wordListMode: PropTypes.oneOf( [ 'replace', 'add', 'remove' ] ),
	buttons: PropTypes.node,
	onToggle: PropTypes.func,
	open: PropTypes.bool,
};
