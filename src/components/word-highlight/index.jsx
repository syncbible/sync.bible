// External
import { useEffect, useLayoutEffect, useState } from 'react';
import { useSelector } from 'react-redux';

// Internal
import { getHighlightStyle } from '../strongs-color';
import { isValidWord } from '../../lib/word.js';

// Elements we've styled, and the properties we set on each, so we can undo it.
let styled = [];

function setStyle( element, property, value ) {
	element.style.setProperty( property, value, 'important' );
	styled.push( [ element, property ] );
}

function clearHighlight() {
	styled.forEach( ( [ element, property ] ) => {
		element.style.removeProperty( property );
	} );
	styled = [];
}

// Highlights the words by styling the matching elements directly. Swapping
// the text of a <style> element instead makes the browser recheck the styles
// of everything on the page, which is slow with thousands of words showing.
function applyHighlight( words, outline, settings, strongsObjectWithFamilies ) {
	clearHighlight();
	words.forEach( ( word ) => {
		if ( ! isValidWord( word ) ) {
			return;
		}
		const { className, background, color } = getHighlightStyle(
			word,
			settings.highlightWordsWith,
			strongsObjectWithFamilies
		);
		const elements = document.getElementsByClassName( className );
		for ( let i = 0; i < elements.length; i++ ) {
			const element = elements[ i ];
			if ( outline ) {
				setStyle( element, 'outline', '3px solid ' + background );
				continue;
			}
			setStyle( element, 'color', color );
			setStyle( element, 'background-color', background );
			const svgs = element.getElementsByTagName( 'svg' );
			for ( let j = 0; j < svgs.length; j++ ) {
				setStyle( svgs[ j ], 'fill', color );
			}
		}
	} );
}

const WordHighlight = () => {
	const [ word, setHighlightedWord ] = useState( '' );
	const settings = useSelector( ( state ) => state.settings );
	const searchSelect = useSelector( ( state ) => state.searchSelect );
	const strongsObjectWithFamilies = useSelector(
		( state ) => state.data.strongsObjectWithFamilies
	);

	// Make this available externally.
	useEffect( () => {
		window.updateAppComponent = ( key, value ) => {
			setHighlightedWord( value );
		};
	}, [] );

	useLayoutEffect( () => {
		let words = word || [];
		if ( typeof words === 'string' ) {
			words = [ words ];
		}
		applyHighlight(
			words,
			!! searchSelect,
			settings,
			strongsObjectWithFamilies
		);
	}, [ word, searchSelect, settings, strongsObjectWithFamilies ] );

	useEffect( () => clearHighlight, [] );

	return null;
};

export default WordHighlight;
