// External
import React, { useState, useRef } from 'react';
import { useDispatch } from 'react-redux';
import PropTypes from 'prop-types';

// Internal
import { goToReferenceAction } from '../../actions';
import ReferenceText from '../reference-text';
import styles from './styles.module.scss';
import { getNextChapterNumber } from '../../lib/keyboard-navigation';

const BookControl = ( { chapters, name, active, onSetActiveBook } ) => {
	const dispatch = useDispatch();
	const [ chapter, setChapter ] = useState( 1 );
	const [ touchChapter, setTouchChapter ] = useState( false );
	const referenceSelector = useRef( null );
	const handleGoToReference = () => {
		dispatch( goToReferenceAction( { book: name, chapter, verse: 1 } ) );
	};

	// Left and right choose a chapter, like moving the mouse, and up and down
	// another book.
	const handleKeyDown = ( event ) => {
		if ( event.altKey || event.ctrlKey || event.metaKey ) {
			return;
		}
		const { currentTarget, key } = event;
		const newChapter = getNextChapterNumber( chapter, chapters, key );
		if ( newChapter ) {
			setChapter( newChapter );
		} else if ( key === 'ArrowUp' ) {
			currentTarget.previousElementSibling?.focus();
		} else if ( key === 'ArrowDown' ) {
			currentTarget.nextElementSibling?.focus();
		} else if ( key === 'Enter' || key === ' ' ) {
			handleGoToReference();
		} else {
			return;
		}
		event.preventDefault();
	};

	const handleMouseMove = ( event ) => {
		handleSetChapter( event.clientX );
	};

	const handleTouchMove = ( event ) => {
		if ( event.touches ) {
			setTouchChapter( true );
			handleSetChapter( event.touches[ 0 ].clientX );
		}
	};

	const handleTouchEnd = () => {
		setTouchChapter( false );
		handleGoToReference();
	};

	const handleSetChapter = ( clientX ) => {
		const width = referenceSelector.current.offsetWidth;
		const position = clientX - 60; // 60 is the sidebar width
		const spacing = width / chapters;
		let newChapter = Math.ceil( position / spacing );

		if ( newChapter < 1 ) {
			newChapter = 1;
		}

		if ( newChapter > chapters ) {
			newChapter = chapters;
		}

		setChapter( newChapter );
	};

	var buttonText = touchChapter ? chapter : '';
	return (
		<div
			className={ styles.bookControl }
			onClick={ handleGoToReference }
			onMouseMove={ handleMouseMove }
			onTouchMove={ handleTouchMove }
			onTouchEnd={ handleTouchEnd }
			ref={ referenceSelector }
			role="slider"
			tabIndex={ active ? 0 : -1 }
			aria-label={ name }
			aria-valuemin={ 1 }
			aria-valuemax={ chapters }
			aria-valuenow={ chapter }
			onFocus={ onSetActiveBook }
			onKeyDown={ handleKeyDown }
		>
			<ReferenceText reference={ { book: name } } />{ ' ' }
			<span onTouchEnd={ handleGoToReference } className="chapter-number">
				{ chapter }
			</span>
			<span className={ styles.go }>{ buttonText }</span>
		</div>
	);
};

BookControl.propTypes = {
	chapters: PropTypes.number.isRequired,
	name: PropTypes.string.isRequired,
	active: PropTypes.bool,
	onSetActiveBook: PropTypes.func,
};

export default React.memo( BookControl );
