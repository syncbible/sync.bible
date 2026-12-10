// A stem that leaves one word vertically and curves into the next.
export const stem = ( from, to ) => {
	const middle = ( from.y + to.y ) / 2;
	return `M${ from.x },${ from.y }C${ from.x },${ middle } ${ to.x },${ middle } ${ to.x },${ to.y }`;
};
