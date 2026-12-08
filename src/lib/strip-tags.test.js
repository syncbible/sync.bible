import { test } from 'node:test';
import assert from 'node:assert/strict';

import { stripTags } from './strip-tags.js';

test( 'stripTags removes OSIS, HTML and GBF tags', () => {
	assert.equal(
		stripTags( 'darkness <FI>is<Fi> on the face' ),
		'darkness is on the face'
	);
	assert.equal(
		stripTags( 'made <hi type="italic">it</hi> good. </div>' ),
		'made it good. '
	);
	assert.equal( stripTags( 'peace.<br />As' ), 'peace.As' );
	assert.equal( stripTags( '诚心<WAHb>' ), '诚心' );
} );

test( 'stripTags keeps text in angle-bracket quotes', () => {
	assert.equal(
		stripTags( '<<A Psalm of David, when he fled.>> LORD, how' ),
		'<<A Psalm of David, when he fled.>> LORD, how'
	);
	assert.equal(
		stripTags( 'ayuu <<Haw>> yidhaahdaa' ),
		'ayuu <<Haw>> yidhaahdaa'
	);
	assert.equal(
		stripTags( '<Bez şagirdxoxun saga>' ),
		'<Bez şagirdxoxun saga>'
	);
} );
