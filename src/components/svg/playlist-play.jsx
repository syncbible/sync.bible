// External
import PropTypes from 'prop-types';

const PlaylistPlay = ( { fill } ) => (
	<svg width="24" height="24" viewBox="0 0 24 24">
		<path
			d="M19 9H2v2h17V9zm0-4H2v2h17V5zM2 15h13v-2H2v2zm15-2v6l5-3-5-3z"
			fill={ fill }
		/>
	</svg>
);

PlaylistPlay.propTypes = {
	fill: PropTypes.string,
};

export default PlaylistPlay;
