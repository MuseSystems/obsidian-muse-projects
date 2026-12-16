import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statusApplyNotice, statusBaseApplyNotice } from '../src/statusApplyNotice';

test('an apply notice names the report when that comparison changed', () => {
	const written = statusBaseApplyNotice({
		root: 'Templates',
		written: 2,
		unchanged: 3,
		failed: 0,
		bases: 5,
		noRoot: false,
		noFolder: false,
		badPath: null,
	});
	assert.equal(
		written,
		'Wrote status comparisons in 2 base files in Templates. The seed hash is unchanged.',
	);
	assert.equal(
		statusApplyNotice(written, true),
		'Wrote status comparisons in 2 base files in Templates. The seed hash is unchanged. The active-projects report uses the active project statuses.',
	);
	assert.equal(statusApplyNotice(written, false), written);
	assert.equal(
		statusBaseApplyNotice({
			root: 'Templates',
			written: 0,
			unchanged: 4,
			failed: 0,
			bases: 4,
			noRoot: false,
			noFolder: false,
			badPath: null,
		}),
		'Installed bases already match these status lists.',
	);
	assert.equal(
		statusApplyNotice(null, true),
		'The active-projects report uses the active project statuses.',
	);
});
