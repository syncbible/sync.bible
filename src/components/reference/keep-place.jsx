// External
import { Component } from 'react';
import PropTypes from 'prop-types';

// Internal
import { getPlace, restorePlace } from '../../lib/keep-place';

/**
 * Keeps the same verse in the same place on the screen when the text changes,
 * as verses are different heights in different versions.
 *
 * This is a class because the place has to be found just before the page is
 * updated, and there isn't a hook for that.
 */
export default class KeepPlace extends Component {
	static propTypes = {
		scroller: PropTypes.object.isRequired,
		// The place is kept whenever this changes.
		text: PropTypes.string.isRequired,
	};

	place = null;

	getSnapshotBeforeUpdate( prevProps ) {
		const scroller = this.props.scroller.current;
		if ( ! scroller || prevProps.text === this.props.text ) {
			return null;
		}
		// Browsers also try to keep the place, but by whichever element they
		// choose, so stop them from moving it again after this has.
		scroller.style.overflowAnchor = 'none';
		cancelAnimationFrame( this.frame );
		this.frame = requestAnimationFrame( () => {
			this.frame = requestAnimationFrame( () => {
				scroller.style.overflowAnchor = '';
			} );
		} );
		return { scroller, place: getPlace( scroller, this.place ) };
	}

	componentDidUpdate( prevProps, prevState, snapshot ) {
		// If the chapter changed as well then this is a new element.
		if (
			snapshot?.place &&
			snapshot.scroller === this.props.scroller.current
		) {
			this.place = restorePlace( snapshot.scroller, snapshot.place );
		}
	}

	componentWillUnmount() {
		cancelAnimationFrame( this.frame );
	}

	render() {
		return null;
	}
}
