import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveCalendarDate } from '../src/dates';

const TODAY = '2026-12-05';

test('a calendar date is kept and a day offset is counted from today', () => {
	assert.equal(resolveCalendarDate(' 2026-12-01 ', TODAY), '2026-12-01');
	assert.equal(resolveCalendarDate('0', TODAY), TODAY);
	assert.equal(resolveCalendarDate('+0', TODAY), TODAY);
	assert.equal(resolveCalendarDate('-0', TODAY), TODAY);
	assert.equal(resolveCalendarDate('5', TODAY), '2026-12-10');
	assert.equal(resolveCalendarDate('+5', TODAY), '2026-12-10');
	assert.equal(resolveCalendarDate('-5', TODAY), '2026-11-30');
	assert.equal(resolveCalendarDate('+05', TODAY), '2026-12-10');
});

test('a day offset can cross a year boundary', () => {
	assert.equal(resolveCalendarDate('-10', '2026-01-03'), '2025-12-24');
	assert.equal(resolveCalendarDate('40', '2026-12-05'), '2027-01-14');
});

test('a blank, a partial date, and an impossible day are refused', () => {
	assert.equal(resolveCalendarDate('', TODAY), null);
	assert.equal(resolveCalendarDate('   ', TODAY), null);
	assert.equal(resolveCalendarDate('2026-2-1', TODAY), null);
	assert.equal(resolveCalendarDate('2026-02-31', TODAY), null);
	assert.equal(resolveCalendarDate('+ 5', TODAY), null);
	assert.equal(resolveCalendarDate('++5', TODAY), null);
	assert.equal(resolveCalendarDate('5.5', TODAY), null);
	assert.equal(resolveCalendarDate('+', TODAY), null);
	assert.equal(resolveCalendarDate(String(Number.MAX_SAFE_INTEGER), TODAY), null);
});
