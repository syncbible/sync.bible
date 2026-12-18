// Fills in browser features that older phones don't have, such as iOS 12–15
// and Android phones that no longer get Chrome updates. Each page's entry file
// imports this first, so it runs before anything else.
//
// The build (build.target in vite.config.js) rewrites new syntax for these
// browsers, but it can't add missing functions, so they go here. Only add
// what the app or its libraries call without checking first. Each one is
// skipped where the browser already has it.

const define = ( object, name, value ) => {
	if ( ! ( name in object ) ) {
		Object.defineProperty( object, name, {
			value,
			writable: true,
			configurable: true,
		} );
	}
};

// Safari 12.1, Chrome 71
if ( typeof globalThis === 'undefined' ) {
	window.globalThis = window;
}

// Safari 12.1, Chrome 71. Used by the router.
define( window, 'queueMicrotask', ( callback ) => {
	Promise.resolve()
		.then( callback )
		.catch( ( error ) =>
			setTimeout( () => {
				throw error;
			} )
		);
} );

// Safari 13, Chrome 76. Used to load parts of the app on demand.
define( Promise, 'allSettled', ( promises ) =>
	Promise.all(
		Array.from( promises, ( promise ) =>
			Promise.resolve( promise ).then(
				( value ) => ( { status: 'fulfilled', value } ),
				( reason ) => ( { status: 'rejected', reason } )
			)
		)
	)
);

// Safari 12.1, Chrome 73
define( Object, 'fromEntries', ( entries ) => {
	const object = {};
	for ( const [ key, value ] of entries ) {
		object[ key ] = value;
	}
	return object;
} );

// Safari 12, Chrome 69
define( Array.prototype, 'flat', function ( depth = 1 ) {
	return depth < 1
		? Array.prototype.slice.call( this )
		: Array.prototype.reduce.call(
				this,
				( flat, item ) =>
					flat.concat(
						Array.isArray( item ) ? item.flat( depth - 1 ) : item
					),
				[]
		  );
} );
define( Array.prototype, 'flatMap', function ( callback, thisArg ) {
	return Array.prototype.map.call( this, callback, thisArg ).flat();
} );

// Safari 15.4, Chrome 92
const at = function ( index ) {
	const length = this.length;
	let i = Math.trunc( index ) || 0;
	if ( i < 0 ) {
		i += length;
	}
	return i < 0 || i >= length ? undefined : this[ i ];
};
define( Array.prototype, 'at', at );
define( String.prototype, 'at', at );

// Safari 15.4, Chrome 97
define( Array.prototype, 'findLast', function ( callback, thisArg ) {
	for ( let i = this.length - 1; i >= 0; i-- ) {
		if ( callback.call( thisArg, this[ i ], i, this ) ) {
			return this[ i ];
		}
	}
	return undefined;
} );

// Safari 13.1, Chrome 85
define( String.prototype, 'replaceAll', function ( search, replacement ) {
	if ( search instanceof RegExp ) {
		return this.replace( search, replacement );
	}
	return this.split( search ).join( replacement );
} );

// Safari 14, Chrome 86. Used by the word grid and word tree.
if ( typeof Element !== 'undefined' ) {
	define( Element.prototype, 'replaceChildren', function ( ...nodes ) {
		while ( this.firstChild ) {
			this.removeChild( this.firstChild );
		}
		this.append( ...nodes );
	} );

	// Safari 12, Chrome 69
	define( Element.prototype, 'toggleAttribute', function ( name, force ) {
		const on = force === undefined ? ! this.hasAttribute( name ) : !! force;
		if ( on ) {
			this.setAttribute( name, '' );
		} else {
			this.removeAttribute( name );
		}
		return on;
	} );
}

// Safari 13.1, Chrome 64. The Bible text's scrolling list (react-virtuoso)
// needs this to know how tall each chapter is. This stand-in checks the
// size of what it's watching after the page changes or the window resizes,
// which is enough for that, but not a full copy of the real thing.
if ( typeof window.ResizeObserver === 'undefined' ) {
	const observers = new Set();
	let scheduled = false;

	const checkAll = () => {
		scheduled = false;
		observers.forEach( ( observer ) => observer.check() );
	};
	const schedule = () => {
		if ( ! scheduled ) {
			scheduled = true;
			requestAnimationFrame( checkAll );
		}
	};

	let watching = false;
	const watchPage = () => {
		if ( watching ) {
			return;
		}
		watching = true;
		window.addEventListener( 'resize', schedule );
		window.addEventListener( 'orientationchange', schedule );
		window.addEventListener( 'load', schedule );
		// Fonts loading or images arriving change sizes too.
		document.addEventListener( 'load', schedule, true );
		new MutationObserver( schedule ).observe( document.documentElement, {
			attributes: true,
			characterData: true,
			childList: true,
			subtree: true,
		} );
	};

	window.ResizeObserver = class ResizeObserver {
		constructor( callback ) {
			this.callback = callback;
			this.targets = new Map();
		}

		observe( target ) {
			if ( this.targets.has( target ) ) {
				return;
			}
			// null, so the first check always reports, like the real one.
			this.targets.set( target, null );
			observers.add( this );
			watchPage();
			schedule();
		}

		unobserve( target ) {
			this.targets.delete( target );
			if ( ! this.targets.size ) {
				observers.delete( this );
			}
		}

		disconnect() {
			this.targets.clear();
			observers.delete( this );
		}

		check() {
			const entries = [];
			this.targets.forEach( ( last, target ) => {
				const width = target.offsetWidth;
				const height = target.offsetHeight;
				if ( last && last.width === width && last.height === height ) {
					return;
				}
				this.targets.set( target, { width, height } );
				const contentRect = target.getBoundingClientRect();
				entries.push( {
					target,
					contentRect,
					borderBoxSize: [ { inlineSize: width, blockSize: height } ],
					contentBoxSize: [
						{
							inlineSize: contentRect.width,
							blockSize: contentRect.height,
						},
					],
				} );
			} );
			if ( entries.length ) {
				this.callback( entries, this );
			}
		}
	};
}
