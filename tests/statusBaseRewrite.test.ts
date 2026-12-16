import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { rewriteActiveProjectsBase, rewriteTaskTodoBase } from '../src/statusBaseRewrite';
import {
	DEFAULT_PROJECT_STATUSES,
	DEFAULT_TASK_TODO_STATUSES,
	type StatusValue,
} from '../src/statusLists';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const basesDir = path.join(pluginRoot, 'templates/bases');

function bases(): { name: string; content: string }[] {
	return readdirSync(basesDir)
		.filter((name) => name.endsWith('.base'))
		.sort()
		.map((name) => ({ name, content: readFileSync(path.join(basesDir, name), 'utf8') }));
}

function assertText(actual: string, expected: string, label: string): void {
	if (actual === expected) return;
	const left = actual.split('\n');
	const right = expected.split('\n');
	const lines = Math.max(left.length, right.length);
	for (let i = 0; i < lines; i += 1) {
		if (left[i] !== right[i]) {
			assert.fail(`${label} line ${i + 1}\n- ${right[i] ?? ''}\n+ ${left[i] ?? ''}`);
		}
	}
}

const CUSTOM: StatusValue[] = [
	{ value: 'queued', type: 'inactive', cycles: true },
	{ value: 'backlog', type: 'inactive', cycles: true },
	{ value: 'doing', type: 'active', cycles: true },
	{ value: 'active', type: 'active', cycles: true },
	{ value: 'hold', type: 'waiting', cycles: false },
	{ value: 'blocked', type: 'waiting', cycles: false },
	{ value: 'shipped', type: 'completed', cycles: true },
	{ value: 'done', type: 'completed', cycles: false },
	{ value: 'dropped', type: 'cancelled', cycles: false },
	{ value: 'cancelled', type: 'cancelled', cycles: false },
];

const SHORTER: StatusValue[] = CUSTOM.filter(
	(item) => item.value !== 'shipped' && item.value !== 'doing' && item.value !== 'queued',
);

test('the starting list leaves every shipped base unchanged', () => {
	for (const base of bases()) {
		assertText(
			rewriteTaskTodoBase(base.content, DEFAULT_TASK_TODO_STATUSES),
			base.content,
			base.name,
		);
	}
});

test('project bases are not rewritten from the task list', () => {
	for (const name of ['active-projects.base', 'projects.base']) {
		const content = readFileSync(path.join(basesDir, name), 'utf8');
		assertText(rewriteTaskTodoBase(content, CUSTOM), content, name);
	}
});

test('a task list expands each functional comparison and keeps grouping', () => {
	const dailyTodos = readFileSync(path.join(basesDir, 'daily-todos.base'), 'utf8');
	const todos = rewriteTaskTodoBase(dailyTodos, CUSTOM);
	assert.equal(
		todos.includes(
			[
				'            - formula.noteStatus == "doing"',
				'            - formula.noteStatus == "active"',
				'            - and:',
				'                - or:',
				'                    - formula.noteStatus == "queued"',
				'                    - formula.noteStatus == "backlog"',
			].join('\n'),
		),
		true,
	);
	assert.equal(
		todos.includes(
			[
				'        - or:',
				'            - formula.noteStatus == "shipped"',
				'            - formula.noteStatus == "done"',
				'            - formula.noteStatus == "dropped"',
				'            - formula.noteStatus == "cancelled"',
				'        - formula.noteCompleted.isEmpty() != true',
			].join('\n'),
		),
		true,
	);
	assert.equal(
		todos.includes(
			[
				'        - or:',
				'            - formula.noteStatus == "queued"',
				'            - formula.noteStatus == "backlog"',
				'        - formula.isDependencyBlocked != true',
				'        - formula.isScheduledOnOrBeforeToday != true',
			].join('\n'),
		),
		true,
	);
	assert.equal(todos.includes('property: formula.noteStatus'), dailyTodos.includes('property: formula.noteStatus'));

	const dailyTasks = rewriteTaskTodoBase(
		readFileSync(path.join(basesDir, 'daily-tasks.base'), 'utf8'),
		CUSTOM,
	);
	assert.match(
		dailyTasks,
		/^  isOpen: msprj_tsk_status != "shipped" && msprj_tsk_status != "done" && msprj_tsk_status != "dropped" && msprj_tsk_status != "cancelled"$/m,
	);
	assert.equal(
		dailyTasks.includes(
			[
				'            - msprj_tsk_status == "doing"',
				'            - msprj_tsk_status == "active"',
				'            - formula.isClockedIn',
			].join('\n'),
		),
		true,
	);

	const tasks = rewriteTaskTodoBase(readFileSync(path.join(basesDir, 'tasks.base'), 'utf8'), CUSTOM);
	assert.equal(
		tasks.includes(
			[
				'        - formula.noteStatus != "shipped"',
				'        - formula.noteStatus != "done"',
				'        - formula.noteStatus != "dropped"',
				'        - formula.noteStatus != "cancelled"',
				'        - formula.noteStatus != "hold"',
				'        - formula.noteStatus != "blocked"',
				'        - formula.isDependencyBlocked != true',
			].join('\n'),
		),
		true,
	);

	const stale = rewriteTaskTodoBase(readFileSync(path.join(basesDir, 'stale.base'), 'utf8'), CUSTOM);
	assert.equal(
		stale.includes(
			'(formula.ownerFile.properties.msprj_tsk_status == "shipped" || formula.ownerFile.properties.msprj_tsk_status == "done" || formula.ownerFile.properties.msprj_tsk_status == "dropped" || formula.ownerFile.properties.msprj_tsk_status == "cancelled")',
		),
		true,
	);
	assert.equal(
		stale.includes(
			'value.asFile().properties.msprj_tdo_status != "shipped" && value.asFile().properties.msprj_tdo_status != "done" && value.asFile().properties.msprj_tdo_status != "dropped" && value.asFile().properties.msprj_tdo_status != "cancelled"',
		),
		true,
	);

	const project = rewriteTaskTodoBase(
		readFileSync(path.join(basesDir, 'project.base'), 'utf8'),
		CUSTOM,
	);
	assert.equal(project.includes('msprj_prj_status == "active"'), false);
	assert.equal(
		project.includes('property: msprj_tsk_status'),
		readFileSync(path.join(basesDir, 'project.base'), 'utf8').includes('property: msprj_tsk_status'),
	);
	assert.equal(
		project.includes('property: msprj_prj_status'),
		readFileSync(path.join(basesDir, 'project.base'), 'utf8').includes('property: msprj_prj_status'),
	);
});

test('applying a second list replaces the first rewrite', () => {
	const noTerminal = DEFAULT_TASK_TODO_STATUSES.filter(
		(item) => item.type !== 'completed' && item.type !== 'cancelled',
	);
	const noWaiting = DEFAULT_TASK_TODO_STATUSES.filter((item) => item.type !== 'waiting');
	for (const base of bases()) {
		const custom = rewriteTaskTodoBase(base.content, CUSTOM);
		assertText(rewriteTaskTodoBase(custom, CUSTOM), custom, `${base.name} stable`);
		assertText(
			rewriteTaskTodoBase(custom, SHORTER),
			rewriteTaskTodoBase(base.content, SHORTER),
			`${base.name} shorter`,
		);
		assertText(
			rewriteTaskTodoBase(rewriteTaskTodoBase(base.content, noTerminal), DEFAULT_TASK_TODO_STATUSES),
			base.content,
			`${base.name} terminal`,
		);
		assertText(
			rewriteTaskTodoBase(rewriteTaskTodoBase(base.content, noWaiting), DEFAULT_TASK_TODO_STATUSES),
			base.content,
			`${base.name} waiting`,
		);
	}
});

const PROJECT_TWO: StatusValue[] = [
	{ value: 'proposal', type: 'inactive', cycles: false },
	{ value: 'live', type: 'active', cycles: false },
	{ value: 'active', type: 'active', cycles: false },
	{ value: 'paused', type: 'waiting', cycles: false },
	{ value: 'complete', type: 'completed', cycles: false },
	{ value: 'cancelled', type: 'cancelled', cycles: false },
];

const PROJECT_NONE: StatusValue[] = PROJECT_TWO.filter((item) => item.type !== 'active');

const LIVE_ONLY: StatusValue[] = DEFAULT_PROJECT_STATUSES.map((item) =>
	item.value === 'active' ? { ...item, value: 'live' } : item,
);

test('the starting project list leaves active-projects.base unchanged', () => {
	for (const base of bases()) {
		assertText(
			rewriteActiveProjectsBase(base.content, DEFAULT_PROJECT_STATUSES),
			base.content,
			base.name,
		);
	}
});

test('active-projects.base expands the active comparison and other bases stay', () => {
	const original = readFileSync(path.join(basesDir, 'active-projects.base'), 'utf8');
	const rewritten = rewriteActiveProjectsBase(original, PROJECT_TWO);
	assert.equal(
		rewritten.includes(
			[
				'    - or:',
				'        - msprj_prj_status == "live"',
				'        - msprj_prj_status == "active"',
				'    - msprj_prj_daily_surface == true',
			].join('\n'),
		),
		true,
	);
	assert.equal(/^ {4}- msprj_prj_status == "active"$/m.test(rewritten), false);
	assert.equal(/^ {8}- msprj_prj_status == "active"$/m.test(rewritten), true);
	assert.equal(rewritten.includes('property: msprj_prj_org'), original.includes('property: msprj_prj_org'));
	assertText(
		rewriteActiveProjectsBase(original, LIVE_ONLY),
		original.replace('    - msprj_prj_status == "active"', '    - msprj_prj_status == "live"'),
		'live only',
	);
	assert.equal(
		rewriteActiveProjectsBase(original, PROJECT_NONE).includes(
			`    - 'msprj_prj_status == "*" && msprj_prj_status != "*"'`,
		),
		true,
	);
	for (const base of bases()) {
		const next = rewriteActiveProjectsBase(base.content, PROJECT_TWO);
		if (base.name === 'active-projects.base') assert.notEqual(next, base.content);
		else assert.equal(next, base.content, base.name);
	}
});

test('applying a project list again replaces the active comparison', () => {
	const original = readFileSync(path.join(basesDir, 'active-projects.base'), 'utf8');
	const custom = rewriteActiveProjectsBase(original, PROJECT_TWO);
	assertText(rewriteActiveProjectsBase(custom, PROJECT_TWO), custom, 'stable');
	assertText(
		rewriteActiveProjectsBase(custom, DEFAULT_PROJECT_STATUSES),
		original,
		'restore',
	);
	assertText(
		rewriteActiveProjectsBase(rewriteActiveProjectsBase(original, PROJECT_NONE), DEFAULT_PROJECT_STATUSES),
		original,
		'empty then starting',
	);
	const mixed = [
		'filters:',
		'  and:',
		'    - or:',
		'        - msprj_prj_status == "active"',
		'        - msprj_prj_general_admin == true',
		'    - msprj_archetype == "project"',
		'',
	].join('\n');
	assertText(
		rewriteActiveProjectsBase(mixed, PROJECT_TWO),
		[
			'filters:',
			'  and:',
			'    - or:',
			'        - msprj_prj_status == "live"',
			'        - msprj_prj_status == "active"',
			'        - msprj_prj_general_admin == true',
			'    - msprj_archetype == "project"',
			'',
		].join('\n'),
		'mixed or',
	);
});
