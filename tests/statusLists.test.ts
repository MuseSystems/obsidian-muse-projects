import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	DEFAULT_DOCUMENT_STATUSES,
	DEFAULT_ORGANIZATION_STATUSES,
	DEFAULT_PROJECT_STATUSES,
	DEFAULT_TASK_TODO_STATUSES,
	normalizeAppliedProjectActiveStatuses,
	normalizeStatusList,
	normalizeStatusSettings,
	statusListError,
	statusValueError,
} from '../src/statusLists';

test('unset lists load the starting values', () => {
	const settings = normalizeStatusSettings({});
	assert.deepEqual(settings.taskTodoStatuses, DEFAULT_TASK_TODO_STATUSES);
	assert.deepEqual(settings.projectStatuses, DEFAULT_PROJECT_STATUSES);
	assert.deepEqual(settings.organizationStatuses, [
		{ value: 'prospect', type: 'inactive', cycles: false },
		{ value: 'active', type: 'active', cycles: false },
		{ value: 'dormant', type: 'waiting', cycles: false },
		{ value: 'closed', type: 'completed', cycles: false },
		{ value: 'cancelled', type: 'cancelled', cycles: false },
	]);
	assert.deepEqual(settings.documentStatuses, [
		{ value: 'draft', type: 'inactive', cycles: false },
		{ value: 'current', type: 'active', cycles: false },
		{ value: 'in-review', type: 'waiting', cycles: false },
		{ value: 'accepted', type: 'completed', cycles: false },
		{ value: 'withdrawn', type: 'cancelled', cycles: false },
	]);
	assert.deepEqual(settings.organizationStatuses, DEFAULT_ORGANIZATION_STATUSES);
	assert.deepEqual(settings.documentStatuses, DEFAULT_DOCUMENT_STATUSES);
});

test('a stored empty list stays empty, and a bad entry is dropped', () => {
	assert.deepEqual(normalizeStatusList([], DEFAULT_TASK_TODO_STATUSES), []);
	const stored = [
		{ value: ' queued ', type: 'inactive', cycles: true },
		{ value: 'queued', type: 'active', cycles: false },
		{ value: 'bad"id', type: 'active', cycles: true },
		{ value: '   ', type: 'active', cycles: true },
		{ value: 'hold', type: 'paused', cycles: true },
		{ value: 'later', type: 'waiting', cycles: 'yes' },
		{ value: 'keep', type: 'waiting', cycles: false },
		null,
	];
	assert.deepEqual(normalizeStatusList(stored, DEFAULT_TASK_TODO_STATUSES), [
		{ value: 'queued', type: 'inactive', cycles: true },
		{ value: 'keep', type: 'waiting', cycles: false },
	]);
});

test('normalizing a missing list does not alias the starting list', () => {
	const list = normalizeStatusList(undefined, DEFAULT_TASK_TODO_STATUSES);
	const first = list[0];
	assert.ok(first);
	first.cycles = false;
	assert.equal(DEFAULT_TASK_TODO_STATUSES[0]?.cycles, true);
});

test('a cancelled value does not cycle', () => {
	assert.deepEqual(
		normalizeStatusList(
			[
				{ value: 'dropped', type: 'cancelled', cycles: true },
				{ value: 'done', type: 'completed', cycles: true },
			],
			[],
		),
		[
			{ value: 'dropped', type: 'cancelled', cycles: false },
			{ value: 'done', type: 'completed', cycles: true },
		],
	);
});

test('a status value is unique, non-empty, and has no double quote', () => {
	assert.equal(statusValueError('  ', []), 'Status value is required.');
	assert.equal(statusValueError('say "no"', []), 'A status value cannot contain a double quote.');
	assert.equal(statusValueError(' active ', ['active']), 'active is already in this list.');
	assert.equal(statusValueError('hold', ['active']), null);
	assert.equal(
		statusListError([
			{ value: 'active', type: 'active', cycles: true },
			{ value: 'active', type: 'waiting', cycles: false },
		]),
		'active is already in this list.',
	);
	assert.equal(
		statusListError([{ value: 'hold', type: 'waiting', cycles: false }]),
		null,
	);
});

test('an applied active-project list keeps valid values and drops the rest', () => {
	assert.equal(normalizeAppliedProjectActiveStatuses(undefined), null);
	assert.equal(normalizeAppliedProjectActiveStatuses(null), null);
	assert.equal(normalizeAppliedProjectActiveStatuses('active'), null);
	assert.deepEqual(normalizeAppliedProjectActiveStatuses([]), []);
	assert.deepEqual(
		normalizeAppliedProjectActiveStatuses([' live ', 'live', 'bad"quote', '  ', 3, 'active']),
		['live', 'active'],
	);
});
