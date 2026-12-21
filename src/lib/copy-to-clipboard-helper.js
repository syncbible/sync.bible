const copyToClipboardHelper = ( textToCopy ) => {
	let finalText = textToCopy;

	if ( textToCopy.current ) {
		const parentElement = textToCopy.current.parentElement;
		const savedDisplay = parentElement.style.display;
		parentElement.style.display = 'block';

		// Leave dropdowns and their labels out of the copied text.
		const controls = [
			...textToCopy.current.querySelectorAll( 'select, label' ),
		].map( ( element ) => [ element, element.style.display ] );
		controls.forEach( ( [ element ] ) => {
			element.style.display = 'none';
		} );

		// A line holding only a verse number joins the verse after it.
		finalText = textToCopy.current.innerText.replace(
			/^([0-9]+)\n/gm,
			'$1. '
		);

		controls.forEach( ( [ element, display ] ) => {
			element.style.display = display;
		} );
		parentElement.style.display = savedDisplay;
	}

	const textarea = document.createElement( 'textarea' );
	textarea.value = finalText;
	document.body.appendChild( textarea );
	textarea.select();
	document.execCommand( 'copy' );
	textarea.remove();
};

export default copyToClipboardHelper;
