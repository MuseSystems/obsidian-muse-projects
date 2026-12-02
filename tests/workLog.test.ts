import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	formatWorkLogHeading,
	parseWorkLogDateFormat,
	parseWorkLogHeadingLevel,
	parseWorkLogLabel,
	workLogInsertText,
} from '../src/workLog';

test('the work log heading uses level, label, and stamp', () => {
	assert.equal(
		formatWorkLogHeading({ level: 4, label: 'Work Notes', stamp: '2026-12-01 14:05' }),
		'#### Work Notes: 2026-12-01 14:05',
	);
	assert.equal(
		formatWorkLogHeading({ level: 9, label: '  ', stamp: '2026-12-01 14:05' }),
		'#### 2026-12-01 14:05',
	);
	assert.equal(parseWorkLogHeadingLevel(2), 2);
	assert.equal(parseWorkLogHeadingLevel(0), 4);
	assert.equal(parseWorkLogLabel(undefined), 'Work Notes');
	assert.equal(parseWorkLogLabel(''), '');
	assert.equal(parseWorkLogDateFormat('  '), 'YYYY-MM-DD HH:mm');
	assert.equal(parseWorkLogDateFormat('HH:mm'), 'HH:mm');
});

test('a work log insertion starts a new line when the cursor is past column 0', () => {
	const heading = '#### Work Notes: 2026-12-01 14:05';
	assert.equal(workLogInsertText(heading, 0), `${heading}\n`);
	assert.equal(workLogInsertText(heading, 4), `\n${heading}\n`);
});
