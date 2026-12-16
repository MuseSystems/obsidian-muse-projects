import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MSPRJ_PRJ_STATUS_VALUES, MSPRJ_TSK_STATUS_VALUES } from '../src/constants';
import {
	DEFAULT_PROJECT_STATUSES,
	DEFAULT_TASK_TODO_STATUSES,
	type StatusValue,
} from '../src/statusLists';
import {
	closeButtonStatus,
	firstCycledStatus,
	nextCycledStatus,
	taskStatusPresentation,
} from '../src/taskStatuses';
import { findWikilinks, frontmatterLinkPath, linesFromText, taskLinkPath } from '../src/wikilinks';
import { taskCardPills } from '../src/taskCardPills';

const LIST = DEFAULT_TASK_TODO_STATUSES;

test('status ids stay aligned with the stored vocabulary', () => {
	assert.deepEqual(
		LIST.map((status) => status.value),
		[...MSPRJ_TSK_STATUS_VALUES],
	);
	assert.deepEqual(
		DEFAULT_PROJECT_STATUSES.map((status) => status.value),
		[...MSPRJ_PRJ_STATUS_VALUES],
	);
	assert.equal(
		DEFAULT_PROJECT_STATUSES.every((status) => status.cycles === false),
		true,
	);
});

test('click cycle is backlog, active, done', () => {
	assert.deepEqual(
		LIST.filter((status) => status.cycles).map((status) => status.value),
		['backlog', 'active', 'done'],
	);
	assert.equal(firstCycledStatus(LIST), 'backlog');
	assert.equal(nextCycledStatus('backlog', LIST), 'active');
	assert.equal(nextCycledStatus('active', LIST), 'done');
	assert.equal(nextCycledStatus('done', LIST), 'backlog');
	assert.equal(nextCycledStatus(' done ', LIST), 'backlog');
});

test('a click enters the cycle at backlog from outside it', () => {
	for (const current of ['blocked', 'cancelled', 'nope', '', '  ', null, 3]) {
		assert.equal(nextCycledStatus(current, LIST), 'backlog', String(current));
	}
});

test('presentation follows the type and keeps unknown text', () => {
	assert.deepEqual(taskStatusPresentation(' active ', LIST), {
		text: 'active',
		known: true,
		mark: 'active',
		strike: false,
		color: 'var(--msprj-status-active)',
	});
	assert.equal(taskStatusPresentation('done', LIST).strike, true);
	assert.equal(taskStatusPresentation('cancelled', LIST).strike, true);
	assert.equal(taskStatusPresentation('blocked', LIST).mark, 'blocked');
	assert.deepEqual(taskStatusPresentation('nope', LIST), {
		text: 'nope',
		known: false,
		mark: 'unknown',
		strike: false,
		color: null,
	});
	assert.equal(taskStatusPresentation(null, LIST).text, '');
});

test('a click walks cycling values and every value of a type shares that mark', () => {
	const custom: StatusValue[] = [
		{ value: 'queued', type: 'inactive', cycles: true },
		{ value: 'hold', type: 'waiting', cycles: false },
		{ value: 'doing', type: 'active', cycles: true },
		{ value: 'shipped', type: 'completed', cycles: true },
		{ value: 'archived', type: 'completed', cycles: false },
		{ value: 'dropped', type: 'cancelled', cycles: false },
	];
	assert.equal(firstCycledStatus(custom), 'queued');
	assert.equal(nextCycledStatus('queued', custom), 'doing');
	assert.equal(nextCycledStatus('doing', custom), 'shipped');
	assert.equal(nextCycledStatus('shipped', custom), 'queued');
	assert.equal(nextCycledStatus('hold', custom), 'queued');
	assert.equal(nextCycledStatus('archived', custom), 'queued');
	assert.equal(nextCycledStatus('legacy', custom), 'queued');
	assert.equal(taskStatusPresentation('hold', custom).mark, 'blocked');
	assert.equal(taskStatusPresentation('shipped', custom).mark, 'done');
	assert.equal(taskStatusPresentation('archived', custom).mark, 'done');
	assert.equal(taskStatusPresentation('archived', custom).strike, true);
	assert.equal(taskStatusPresentation('dropped', custom).mark, 'cancelled');
	assert.equal(taskStatusPresentation('legacy', custom).known, false);
	assert.equal(taskStatusPresentation('legacy', custom).text, 'legacy');
	assert.equal(firstCycledStatus([{ value: 'x', type: 'active', cycles: false }]), '');
	assert.equal(nextCycledStatus('x', [{ value: 'x', type: 'active', cycles: false }]), 'x');
});

test('a cancelled value stays off the click, and the close buttons pick their strings', () => {
	const list: StatusValue[] = [
		{ value: 'queued', type: 'inactive', cycles: true },
		{ value: 'archived', type: 'completed', cycles: false },
		{ value: 'dropped', type: 'cancelled', cycles: true },
		{ value: 'shipped', type: 'completed', cycles: true },
		{ value: 'void', type: 'cancelled', cycles: false },
	];
	assert.equal(nextCycledStatus('queued', list), 'shipped');
	assert.equal(nextCycledStatus('shipped', list), 'queued');
	assert.equal(nextCycledStatus('dropped', list), 'queued');
	assert.equal(firstCycledStatus(list), 'queued');
	assert.equal(closeButtonStatus(list, 'completed'), 'shipped');
	assert.equal(closeButtonStatus(list, 'cancelled'), 'dropped');
	assert.equal(closeButtonStatus(DEFAULT_TASK_TODO_STATUSES, 'completed'), 'done');
	assert.equal(closeButtonStatus(DEFAULT_TASK_TODO_STATUSES, 'cancelled'), 'cancelled');
	assert.equal(
		closeButtonStatus([{ value: 'done', type: 'completed', cycles: false }], 'completed'),
		'',
	);
	assert.equal(
		closeButtonStatus([{ value: 'backlog', type: 'inactive', cycles: true }], 'cancelled'),
		'',
	);
});

test('a line that is only a task link is a block span', () => {
	const spans = findWikilinks(linesFromText('- [[eng]]\nsee [[ab]] now\n12. [[task]]'));
	assert.deepEqual(
		spans.map((span) => [span.from, span.to, span.inner, span.block]),
		[
			[0, 9, 'eng', true],
			[14, 20, 'ab', false],
			[25, 37, 'task', true],
		],
	);
});

test('second line offsets skip the newline', () => {
	const spans = findWikilinks(linesFromText('[[a]]\n[[b]]'));
	assert.deepEqual(
		spans.map((span) => [span.from, span.to, span.inner, span.block]),
		[
			[0, 5, 'a', true],
			[6, 11, 'b', true],
		],
	);
});

test('fenced code, inline code, embeds, and escapes are not task links', () => {
	const text = ['[[keep]]', '```', '[[hide]]', '```', 'say `[[no]]` [[yes]]', '![[embed]]', '\\[[nope]]'].join(
		'\n',
	);
	assert.deepEqual(
		findWikilinks(linesFromText(text)).map((span) => span.inner),
		['keep', 'yes'],
	);
	assert.deepEqual(
		findWikilinks(linesFromText('[[a]]\n```\n[[b]]')).map((span) => span.inner),
		['a'],
	);
	assert.deepEqual(
		findWikilinks(linesFromText('~~~\n[[a]]\n~~~\n[[b]]')).map((span) => span.inner),
		['b'],
	);
});

test('a markdown checkbox line stays inline', () => {
	const spans = findWikilinks(linesFromText('- [ ] [[task]]'));
	assert.equal(spans.length, 1);
	assert.equal(spans[0]?.block, false);
	assert.equal(spans[0]?.inner, 'task');
});

test('visible ranges skip hidden lines and still honor fences above them', () => {
	const fenced = linesFromText('```\n[[inside]]\n');
	const hidden = fenced[1];
	assert.ok(hidden);
	assert.deepEqual(
		findWikilinks(fenced, [{ from: hidden.from, to: hidden.to }]).map((span) => span.inner),
		[],
	);
	const open = linesFromText('[[above]]\n[[shown]]\n');
	const shown = open[1];
	assert.ok(shown);
	assert.deepEqual(
		findWikilinks(open, [{ from: shown.from, to: shown.to }]).map((span) => span.inner),
		['shown'],
	);
});

test('frontmatter links drop the alias and the heading', () => {
	assert.equal(frontmatterLinkPath('[[Project|Alias]]'), 'Project');
	assert.equal(frontmatterLinkPath('[[Folder/Project#heading]]'), 'Folder/Project');
	assert.equal(frontmatterLinkPath('Project|Alias'), 'Project');
	assert.equal(frontmatterLinkPath('  '), '');
});

test('task link paths drop aliases and reject subpaths', () => {
	assert.equal(taskLinkPath('note|alias'), 'note');
	assert.equal(taskLinkPath('folder/note'), 'folder/note');
	assert.equal(taskLinkPath('  note  '), 'note');
	assert.equal(taskLinkPath('note#Head'), null);
	assert.equal(taskLinkPath('note#^id'), null);
	assert.equal(taskLinkPath('note#Head|alias'), null);
	assert.equal(taskLinkPath('|alias'), null);
	assert.equal(taskLinkPath('#head'), null);
});

test('card pills keep code and project and omit empty dates', () => {
	const task = {
		code: 'BPRJ001-00001',
		project: 'Billable project',
		scheduled: '2026-11-15',
		due: '',
		billable: true,
	};
	assert.deepEqual(taskCardPills(task, 'backlog', true), [
		{ kind: 'code', text: 'BPRJ001-00001' },
		{ kind: 'project', text: 'Billable project' },
		{ kind: 'scheduled', text: 'scheduled 2026-11-15' },
		{ kind: 'billable', text: 'billable' },
	]);
	assert.deepEqual(
		taskCardPills({ ...task, project: '', due: '2026-12-01', billable: false }, 'custom', false),
		[
			{ kind: 'code', text: 'BPRJ001-00001' },
			{ kind: 'scheduled', text: 'scheduled 2026-11-15' },
			{ kind: 'due', text: 'due 2026-12-01' },
			{ kind: 'status', text: 'custom' },
		],
	);
});
