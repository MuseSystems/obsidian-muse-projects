import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendOpenInterval, closeOpenInterval, openRefMatchesTodo, switchOpenInterval } from '../src/clockMutations';
import { prepareForWrite, type TimeEntry } from '../src/timeEntries';

const START = '2026-11-09T09:14:03-08:00';
const END = '2026-11-09T11:02:41-08:00';

function entry(end: string | null, id = '3f1c0a5e-7b14-4d2a-8c91-6e0b4a2d91f7'): TimeEntry {
	return {
		id,
		start: START,
		end,
		note: '',
		ref: '',
		extra: {},
		keyOrder: ['id', 'start', 'end', 'note'],
	};
}

test('closing an open interval sets the end stamp', () => {
	const closed = closeOpenInterval([entry(null)], entry(null).id, END, 'ENG-00001');
	assert.equal(closed.ok, true);
	if (closed.ok) {
		assert.equal(closed.entries[0]?.end, END);
	}
});

test('closing refuses a missing row and a stamp that is not later', () => {
	const missing = closeOpenInterval([entry(END)], entry(null).id, END, 'ENG-00001');
	assert.equal(missing.ok, false);
	const early = closeOpenInterval([entry(null)], entry(null).id, START, 'ENG-00001');
	assert.equal(early.ok, false);
});

test('appending an open interval refuses a list that already has one', () => {
	const refused = appendOpenInterval([entry(null)], END, 'ENG-00001');
	assert.equal(refused.ok, false);
	const added = appendOpenInterval([entry(END)], END, 'ENG-00001');
	assert.equal(added.ok, true);
	if (added.ok) {
		assert.equal(added.entries.length, 2);
		assert.equal(added.entries[1]?.end, null);
		assert.equal(added.entries[1]?.start, END);
		assert.equal(added.entries[1]?.ref, '');
	}
	const fromTodo = appendOpenInterval([entry(END)], END, 'ENG-00001', {
		code: 'todo-00003-learn',
		title: 'tour and write-up',
	});
	assert.equal(fromTodo.ok, true);
	if (fromTodo.ok) {
		assert.equal(fromTodo.entries[1]?.ref, 'todo-00003-learn');
		assert.equal(fromTodo.entries[1]?.note, 'todo-00003-learn - tour and write-up');
	}
});

test('switching closes the open row and appends the other to-do', () => {
	const open = entry(null);
	open.ref = 'todo-00001-a';
	open.note = 'todo-00001-a - first';
	const switched = switchOpenInterval([open], open.id, END, 'ENG-00001', {
		code: 'todo-00002-b',
		title: 'second',
	});
	assert.equal(switched.ok, true);
	if (!switched.ok) return;
	assert.equal(switched.entries.length, 2);
	assert.equal(switched.entries[0]?.end, END);
	assert.equal(switched.entries[0]?.ref, 'todo-00001-a');
	assert.equal(switched.entries[0]?.note, 'todo-00001-a - first');
	assert.equal(switched.entries[1]?.start, END);
	assert.equal(switched.entries[1]?.end, null);
	assert.equal(switched.entries[1]?.ref, 'todo-00002-b');
	assert.equal(switched.entries[1]?.note, 'todo-00002-b - second');
	assert.equal(prepareForWrite(switched.entries).ok, true);
});

test('switching from an interval with no ref writes the to-do on the new row', () => {
	const switched = switchOpenInterval([entry(null)], entry(null).id, END, 'ENG-00001', {
		code: 'todo-00002-b',
		title: 'second',
	});
	assert.equal(switched.ok, true);
	if (!switched.ok) return;
	assert.equal(switched.entries[0]?.end, END);
	assert.equal(switched.entries[0]?.ref, '');
	assert.equal(switched.entries[1]?.ref, 'todo-00002-b');
	assert.equal(switched.entries[1]?.note, 'todo-00002-b - second');
});

test('switching refuses a stamp that is not later and a missing open row', () => {
	const early = switchOpenInterval([entry(null)], entry(null).id, START, 'ENG-00001', {
		code: 'todo-00002-b',
		title: 'second',
	});
	assert.equal(early.ok, false);
	const missing = switchOpenInterval([entry(END)], entry(null).id, '2026-11-09T12:00:00-08:00', 'ENG-00001', {
		code: 'todo-00002-b',
		title: 'second',
	});
	assert.equal(missing.ok, false);
});

test('clock out matches the open ref to the to-do code', () => {
	assert.equal(openRefMatchesTodo(undefined, 'todo-00002-b'), false);
	assert.equal(openRefMatchesTodo('', 'todo-00002-b'), false);
	assert.equal(openRefMatchesTodo('todo-00001-a', 'todo-00002-b'), false);
	assert.equal(openRefMatchesTodo('todo-00002-b', 'todo-00002-b'), true);
	assert.equal(openRefMatchesTodo('', ''), true);
});
