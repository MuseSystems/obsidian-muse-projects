import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MSPRJ_ARCHETYPE, MSPRJ_PRJ_GENERAL_ADMIN, MSPRJ_PRJ_ORG } from '../src/constants';
import {
	DEFAULT_TASK_TODO_STATUSES,
	statusTypeBehavior,
	type StatusValue,
} from '../src/statusLists';
import {
	adminNeedsWrite,
	completedDateNeedsWrite,
	completionValueAfterStatusChange,
	listFactsFromProject,
	orgNeedsWrite,
	storedDate,
	taskListWrites,
} from '../src/taskListFields';

const TODAY = '2026-11-15';
const LIST = DEFAULT_TASK_TODO_STATUSES;

function changed(
	previous: unknown,
	next: unknown,
	completed?: unknown,
	previousCompleted?: unknown,
	statuses: readonly StatusValue[] = LIST,
) {
	return completionValueAfterStatusChange(
		previous,
		next,
		TODAY,
		completed,
		previousCompleted,
		statuses,
	);
}

test('done and cancelled are the terminal statuses on the starting list', () => {
	assert.deepEqual(
		LIST.filter((status) => statusTypeBehavior(status.type).terminal).map((status) => status.value),
		['done', 'cancelled'],
	);
});

test('entering or switching a terminal status stamps today', () => {
	assert.equal(changed('active', 'done'), TODAY);
	assert.equal(changed('blocked', 'cancelled'), TODAY);
	assert.equal(changed('done', 'cancelled'), TODAY);
	assert.equal(changed(' cancelled ', 'done'), TODAY);
});

test('leaving a terminal status clears the date, and other moves leave it', () => {
	assert.equal(changed('done', 'active'), null);
	assert.equal(changed('cancelled', 'backlog'), null);
	assert.equal(changed('active', 'blocked'), undefined);
	assert.equal(changed('backlog', 'active'), undefined);
	assert.equal(changed('done', 'done'), undefined);
	assert.equal(changed('done', ' custom '), null);
});

test('a completed value follows its type', () => {
	const custom: StatusValue[] = [
		{ value: 'queued', type: 'inactive', cycles: true },
		{ value: 'shipped', type: 'completed', cycles: false },
	];
	assert.equal(changed('queued', 'shipped', null, null, custom), TODAY);
	assert.equal(changed('shipped', 'queued', TODAY, null, custom), null);
	assert.equal(changed('queued', 'queued', null, null, custom), undefined);
});

test('a completed date written with the status is kept, and an unchanged date stamps today', () => {
	assert.equal(changed('backlog', 'done', '2026-11-14', null), undefined);
	assert.equal(changed('backlog', 'done', null, null), TODAY);
	assert.equal(changed('backlog', 'done', '2026-11-10', '2026-11-10'), TODAY);
	assert.equal(changed('done', 'cancelled', '2026-11-10', '2026-11-10'), TODAY);
	assert.equal(changed('done', 'cancelled', '2026-11-14', '2026-11-10'), undefined);
});

test('a completion write is skipped when the stored calendar day already matches', () => {
	assert.equal(completedDateNeedsWrite('2026-11-15', TODAY), false);
	assert.equal(completedDateNeedsWrite('2026-11-15T00:00:00', TODAY), false);
	assert.equal(completedDateNeedsWrite(null, TODAY), true);
	assert.equal(completedDateNeedsWrite(undefined, TODAY), true);
	assert.equal(completedDateNeedsWrite('2026-11-14', null), true);
	assert.equal(completedDateNeedsWrite(null, null), false);
	assert.equal(completedDateNeedsWrite('2026-11-14', undefined), false);
});

test('a UTC-midnight Date keeps that calendar day', () => {
	assert.equal(storedDate(new Date(Date.UTC(2026, 10, 15))), '2026-11-15');
	assert.equal(storedDate(new Date(2026, 10, 15, 16, 30, 0)), '2026-11-15');
	assert.equal(storedDate(''), null);
	assert.equal(storedDate(4), null);
});

test('org and general admin copy from the project, and missing admin is written', () => {
	assert.deepEqual(
		listFactsFromProject({
			[MSPRJ_ARCHETYPE]: 'project',
			[MSPRJ_PRJ_ORG]: ' SURTECH ',
			[MSPRJ_PRJ_GENERAL_ADMIN]: true,
		}),
		{ org: 'SURTECH', generalAdmin: true },
	);
	assert.deepEqual(listFactsFromProject({ [MSPRJ_ARCHETYPE]: 'project' }), {
		org: null,
		generalAdmin: false,
	});
	assert.equal(listFactsFromProject({ [MSPRJ_ARCHETYPE]: 'task' }), null);
	assert.equal(orgNeedsWrite('SURTECH', 'SURTECH'), false);
	assert.equal(orgNeedsWrite(undefined, 'SURTECH'), true);
	assert.equal(orgNeedsWrite('', null), false);
	assert.equal(adminNeedsWrite(undefined, false), true);
	assert.equal(adminNeedsWrite(false, false), false);
	assert.equal(adminNeedsWrite(true, false), true);
});

test('list sync writes a completion date only for a known status change', () => {
	assert.deepEqual(
		taskListWrites({
			known: true,
			previous: 'active',
			liveStatus: 'done',
			completed: null,
			previousCompleted: null,
			today: TODAY,
			statuses: LIST,
		}),
		{ completed: TODAY },
	);
	assert.equal(
		taskListWrites({
			known: false,
			previous: undefined,
			liveStatus: 'done',
			completed: null,
			previousCompleted: null,
			today: TODAY,
			statuses: LIST,
		}),
		null,
	);
	assert.equal(
		taskListWrites({
			known: true,
			previous: 'active',
			liveStatus: 'active',
			completed: null,
			previousCompleted: null,
			today: TODAY,
			statuses: LIST,
		}),
		null,
	);
	assert.equal(
		taskListWrites({
			known: true,
			previous: 'active',
			liveStatus: 'done',
			completed: '2026-11-14',
			previousCompleted: null,
			today: TODAY,
			statuses: LIST,
		}),
		null,
	);
});
