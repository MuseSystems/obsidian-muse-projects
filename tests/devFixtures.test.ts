import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, stringify } from 'yaml';
import * as constants from '../src/constants';

/**
 * Obsidian 1.15.0 frontmatter writer. Same options as yamlRoundTrip.test.ts.
 * nullStr "" stores an open interval end as `end:`.
 */
const writerOptions = {
	nullStr: '',
	lineWidth: 0,
	aliasDuplicateObjects: false,
};

interface FixtureNote {
	path: string;
	frontmatter: Record<string, unknown>;
	body: string;
}

interface FixtureDates {
	today: string;
	yesterday: string;
	thisMonday: string;
	lastWednesday: string;
	nextMonday: string;
}

interface FixtureModule {
	devFixtures(runDate: Date): FixtureNote[];
	devDailyNote(runDate: Date): { path: string; content: string };
	fixtureDates(runDate: Date): FixtureDates;
	renderFixtureNote(frontmatter: Record<string, unknown>, body: string): string;
}

const repoRoot = repoRootFromBundle();
const fixtures = await loadFixtures(repoRoot);
const UUID_V4 =
	/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;

test('fixture frontmatter uses known keys and round-trips', () => {
	const notes = fixtures.devFixtures(new Date(2026, 10, 28, 15, 4, 5));
	const known = propertyNames();
	const paths = new Set(notes.map((note) => note.path));
	const ids = new Set<string>();
	assert.equal(paths.size, notes.length);

	for (const note of notes) {
		assert.equal(note.path.includes('\\'), false, note.path);
		const rendered = fixtures.renderFixtureNote(note.frontmatter, note.body);
		const parsed = parse(frontmatterText(rendered)) as Record<string, unknown>;
		assert.deepEqual(parsed, note.frontmatter, note.path);
		assert.deepEqual(parse(stringify(note.frontmatter, writerOptions)), note.frontmatter, note.path);

		const used = new Set<string>();
		collectMsprj(note.frontmatter, used);
		for (const key of used) {
			assert.equal(known.has(key), true, key);
		}

		assert.equal(Object.prototype.hasOwnProperty.call(note.frontmatter, 'msprj_owner'), true, note.path);
		assertLinkList([note.frontmatter.msprj_owner], paths, note.path);
		const blocked = note.frontmatter.msprj_tsk_blocked_by ?? note.frontmatter.msprj_tdo_blocked_by;
		if (blocked !== undefined) {
			assert.ok(Array.isArray(blocked), note.path);
			assertLinkList(blocked, paths, note.path);
		}

		const id = note.frontmatter.msprj_id;
		assert.equal(typeof id, 'string', note.path);
		assert.match(id as string, UUID_V4);
		assert.equal(ids.has(id as string), false, note.path);
		ids.add(id as string);
	}
});

test('fixture ids change between runs and paths do not', () => {
	const when = new Date(2026, 10, 28, 15, 4, 5);
	const first = fixtures.devFixtures(when);
	const second = fixtures.devFixtures(when);
	assert.deepEqual(
		first.map((note) => note.path),
		second.map((note) => note.path),
	);
	assert.notEqual(first[0]?.frontmatter.msprj_id, second[0]?.frontmatter.msprj_id);
});

test('fixtures cover the dev vault cases', () => {
	const when = new Date(2026, 10, 28, 15, 4, 5);
	const notes = fixtures.devFixtures(when);
	const dates = fixtures.fixtureDates(when);
	assert.equal(dates.today, '2026-11-28');
	assert.equal(dates.yesterday, '2026-11-27');
	assert.equal(dates.thisMonday, '2026-11-23');
	assert.equal(dates.lastWednesday, '2026-11-18');
	assert.equal(dates.nextMonday, '2026-11-30');

	const dev = one(notes, 'msprj_org_code', 'DEV');
	const sub = one(notes, 'msprj_org_code', 'DEVSUB');
	assert.equal(dev.frontmatter.msprj_owner, null);
	assert.equal(dev.frontmatter.msprj_org_week_start, 'monday');
	assert.match(dev.body, /last-period/);
	assert.equal(ownerPath(sub), dev.path);
	assert.match(sub.body, /last-period/);

	const app = one(notes, 'msprj_prj_code', 'DEVAPP');
	const slice = one(notes, 'msprj_prj_code', 'DEVSLICE');
	const admin = one(notes, 'msprj_prj_code', 'DEVGA');
	const hold = one(notes, 'msprj_prj_code', 'DEVHOLD');
	assert.equal(app.frontmatter.msprj_prj_status, 'active');
	assert.equal(app.frontmatter.msprj_prj_daily_surface, true);
	assert.equal(app.frontmatter.msprj_prj_general_admin, false);
	assert.equal(app.frontmatter.msprj_prj_task_todo, true);
	assert.equal(app.frontmatter.msprj_prj_next_task_id, 8);
	assert.equal(ownerPath(app), dev.path);
	assert.equal(slice.frontmatter.msprj_prj_status, 'active');
	assert.equal(slice.frontmatter.msprj_prj_daily_surface, false);
	assert.equal(slice.frontmatter.msprj_prj_general_admin, false);
	assert.equal(ownerPath(slice), app.path);
	assert.equal(admin.frontmatter.msprj_prj_general_admin, true);
	assert.equal(admin.frontmatter.msprj_prj_daily_surface, true);
	assert.equal(hold.frontmatter.msprj_prj_status, 'on-hold');
	assert.equal(ownerPath(admin), dev.path);
	assert.equal(ownerPath(hold), dev.path);

	const scheduledToday = one(notes, 'msprj_tsk_code', 'DEVAPP-001');
	const scheduledNext = one(notes, 'msprj_tsk_code', 'DEVAPP-002');
	const active = one(notes, 'msprj_tsk_code', 'DEVAPP-003');
	const blocked = one(notes, 'msprj_tsk_code', 'DEVAPP-004');
	const done = one(notes, 'msprj_tsk_code', 'DEVAPP-005');
	const cancelled = one(notes, 'msprj_tsk_code', 'DEVAPP-006');
	const doneYesterday = one(notes, 'msprj_tsk_code', 'DEVAPP-007');
	const adminTask = one(notes, 'msprj_tsk_code', 'DEVGA-001');
	const clock = one(notes, 'msprj_tsk_code', 'DEVSLICE-001');

	assert.equal(scheduledToday.frontmatter.msprj_tsk_status, 'backlog');
	assert.equal(scheduledToday.frontmatter.msprj_tsk_scheduled, dates.today);
	assert.equal(scheduledToday.frontmatter.msprj_todo, true);
	assert.equal(scheduledNext.frontmatter.msprj_tsk_scheduled, dates.nextMonday);
	assert.equal(scheduledNext.frontmatter.msprj_todo, true);
	assert.equal(active.frontmatter.msprj_tsk_status, 'active');
	assert.equal(active.frontmatter.msprj_todo, true);
	assert.equal(active.frontmatter.msprj_tsk_general_admin, false);
	assert.deepEqual(blocked.frontmatter.msprj_tsk_blocked_by, [`[[${active.path}]]`]);
	assert.equal(done.frontmatter.msprj_tsk_status, 'done');
	assert.equal(done.frontmatter.msprj_tsk_completed, dates.today);
	assert.equal(done.frontmatter.msprj_todo, true);
	assert.equal(doneYesterday.frontmatter.msprj_tsk_status, 'done');
	assert.equal(doneYesterday.frontmatter.msprj_tsk_completed, dates.yesterday);
	assert.equal(doneYesterday.frontmatter.msprj_todo, true);
	assert.equal(cancelled.frontmatter.msprj_tsk_status, 'cancelled');
	assert.equal(cancelled.frontmatter.msprj_tsk_completed, dates.lastWednesday);
	assert.equal(adminTask.frontmatter.msprj_tsk_general_admin, true);
	assert.equal(adminTask.frontmatter.msprj_tsk_status, 'active');
	assert.equal(adminTask.frontmatter.msprj_todo, false);
	assert.equal(ownerPath(clock), slice.path);
	assert.equal(clock.frontmatter.msprj_tsk_org, 'DEV');
	assert.equal(clock.frontmatter.msprj_tsk_project_code, 'DEVSLICE');

	const clockEntries = timeEntries(clock);
	assert.equal(clockEntries.length, 3);
	assert.equal(String(clockEntries[0]?.start).slice(0, 10), dates.lastWednesday);
	assert.equal(String(clockEntries[1]?.start).slice(0, 10), dates.thisMonday);
	assert.equal(clockEntries[2]?.end, null);
	assert.match(String(clockEntries[2]?.start), STAMP);
	let opens = 0;
	for (const note of notes) {
		if (note.frontmatter.msprj_archetype !== 'task') continue;
		for (const entry of timeEntries(note)) {
			assert.match(String(entry.start), STAMP);
			if (entry.end === null) opens += 1;
			else assert.match(String(entry.end), STAMP);
		}
		assert.notEqual(note.frontmatter.msprj_tsk_org, 'DEVSUB');
	}
	assert.equal(opens, 1);

	const orgTodo = one(notes, 'msprj_tdo_code', 'todo-00001-dev');
	const projectTodo = one(notes, 'msprj_tdo_code', 'todo-00002-devapp');
	const taskTodo = one(notes, 'msprj_tdo_code', 'todo-00003-devslice-001');
	const docTodo = one(notes, 'msprj_tdo_code', 'todo-00004');
	const looseTodo = one(notes, 'msprj_tdo_code', 'todo-00005');
	assert.equal(ownerPath(orgTodo), dev.path);
	assert.equal(ownerPath(projectTodo), app.path);
	assert.equal(ownerPath(taskTodo), clock.path);
	assert.equal(taskTodo.frontmatter.msprj_tdo_scheduled, dates.today);
	assert.deepEqual(projectTodo.frontmatter.msprj_tdo_blocked_by, [`[[${orgTodo.path}]]`]);
	assert.equal(looseTodo.frontmatter.msprj_owner, null);

	const requirements = one(notes, 'msprj_title', 'Product requirements');
	const design = one(notes, 'msprj_title', 'Product design');
	assert.equal(requirements.frontmatter.msprj_archetype, 'document');
	assert.equal(requirements.frontmatter.msprj_doc_layout, 'requirements');
	assert.equal(design.frontmatter.msprj_archetype, 'document');
	assert.equal(design.frontmatter.msprj_doc_layout, 'design');
	assert.match(dev.body, /!\[\[Templates\/Muse Projects\/bases\/organization\.base#Projects\]\]/);
	assert.match(dev.body, /!\[\[Templates\/Muse Projects\/bases\/organization\.base#Open to-dos\]\]/);
	assert.match(app.body, /!\[\[Templates\/Muse Projects\/bases\/project\.base#Tasks\]\]/);
	assert.match(slice.body, /!\[\[Templates\/Muse Projects\/bases\/project\.base#Sub-projects\]\]/);
	assert.match(requirements.body, /!\[\[Templates\/Muse Projects\/bases\/document\.base#Requirements\]\]/);
	assert.match(requirements.body, /!\[\[Templates\/Muse Projects\/bases\/document\.base#Questions\]\]/);
	assert.match(design.body, /!\[\[Templates\/Muse Projects\/bases\/document\.base#Features\]\]/);
	assert.match(design.body, /!\[\[Templates\/Muse Projects\/bases\/document\.base#Modules\]\]/);
	assert.equal(ownerPath(requirements), dev.path);
	assert.equal(ownerPath(one(notes, 'msprj_title', 'Sign in')), requirements.path);
	assert.equal(ownerPath(one(notes, 'msprj_title', 'Which auth')), requirements.path);
	assert.equal(ownerPath(one(notes, 'msprj_title', 'Account')), requirements.path);
	const moduleNote = one(notes, 'msprj_title', 'Billing');
	assert.equal(moduleNote.frontmatter.msprj_archetype, 'module');
	assert.equal(ownerPath(moduleNote), design.path);
	const feature = one(notes, 'msprj_title', 'Invoices');
	assert.equal(feature.frontmatter.msprj_archetype, 'feature');
	assert.equal(ownerPath(feature), moduleNote.path);
	assert.equal(ownerPath(docTodo), requirements.path);
	assert.equal(one(notes, 'msprj_title', 'Ada Client').frontmatter.msprj_archetype, 'contact');
	assert.equal(ownerPath(one(notes, 'msprj_title', 'Ada Client')), dev.path);
	assert.equal(one(notes, 'msprj_title', 'Dev wiki').frontmatter.msprj_archetype, 'resource');
	assert.equal(ownerPath(one(notes, 'msprj_title', 'Dev wiki')), dev.path);
});

test('the yesterday daily note fills the install token and the date', () => {
	const when = new Date(2026, 10, 28, 15, 4, 5);
	const daily = fixtures.devDailyNote(when);
	assert.equal(daily.path, 'Daily/2026-11-27.md');
	const template = readFileSync(path.join(repoRoot, 'templates', 'daily', 'daily.md'), 'utf8');
	assert.equal(
		daily.content,
		template
			.replaceAll('{{msprj_templates_path}}', 'Templates/Muse Projects')
			.replaceAll('{{date:YYYY-MM-DD}}', '2026-11-27'),
	);
	assert.equal(daily.content.includes('{{msprj_templates_path}}'), false);
	assert.equal(daily.content.includes('{{date:YYYY-MM-DD}}'), false);
	assert.match(daily.content, /^date: "2026-11-27"$/m);
	assert.match(daily.content, /!\[\[Templates\/Muse Projects\/bases\/daily-tasks\.base#Time\]\]/);
	assert.match(daily.content, /!\[\[Templates\/Muse Projects\/bases\/daily-todos\.base#Completed Today\]\]/);
});

test('a Monday run places the current-week interval on that Monday', () => {
	const when = new Date(2026, 10, 23, 8, 0, 0);
	const dates = fixtures.fixtureDates(when);
	assert.equal(dates.thisMonday, dates.today);
	const clock = one(fixtures.devFixtures(when), 'msprj_tsk_code', 'DEVSLICE-001');
	const entries = timeEntries(clock);
	assert.equal(String(entries[1]?.start).startsWith(`${dates.today}T00:00:01`), true);
	assert.equal(entries[1]?.end === null, false);
	assert.equal(entries[2]?.end, null);
});

test('dev-vault refuses an unmarked folder and replaces a marked one', () => {
	const scratch = mkdtempSync(path.join(repoRoot, 'tests', '.out', 'vault-'));
	const unmarked = path.join(scratch, 'unmarked');
	const marked = path.join(scratch, 'marked');
	try {
		const root = runVault(['--path', repoRoot]);
		assert.notEqual(root.status, 0);
		assert.match(root.stderr, /repository root/);

		mkdirSync(unmarked);
		writeFileSync(path.join(unmarked, 'keep.txt'), 'keep');
		const refused = runVault(['--path', unmarked, '--reset']);
		assert.notEqual(refused.status, 0);
		assert.match(refused.stderr, /\.muse-dev-vault is missing/);
		assert.equal(readFileSync(path.join(unmarked, 'keep.txt'), 'utf8'), 'keep');

		const created = runVault(['--path', marked]);
		assert.equal(created.status, 0, created.stderr);
		const again = runVault(['--path', marked]);
		assert.notEqual(again.status, 0);
		assert.match(again.stderr, /already exists/);
		writeFileSync(path.join(marked, 'extra.md'), 'x');
		const reset = runVault(['--reset', '--path', marked]);
		assert.equal(reset.status, 0, reset.stderr);
		assert.equal(existsSync(path.join(marked, 'extra.md')), false);
		assertVault(marked);
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
});

function assertVault(vault: string): void {
	assert.equal(readFileSync(path.join(vault, '.muse-dev-vault'), 'utf8'), '');
	const data = JSON.parse(
		readFileSync(path.join(vault, '.obsidian', 'plugins', 'muse-projects', 'data.json'), 'utf8'),
	) as Record<string, unknown>;
	assert.equal(data.projectTemplatesPath, 'Templates/Muse Projects');
	assert.equal(data.nextTodoId, 6);
	assert.equal(Object.prototype.hasOwnProperty.call(data, 'templateSeeds'), false);
	assert.deepEqual(
		JSON.parse(readFileSync(path.join(vault, '.obsidian', 'community-plugins.json'), 'utf8')),
		['muse-projects'],
	);
	const core = JSON.parse(
		readFileSync(path.join(vault, '.obsidian', 'core-plugins.json'), 'utf8'),
	) as Record<string, boolean>;
	for (const id of [
		'file-explorer',
		'command-palette',
		'properties',
		'bases',
		'daily-notes',
		'backlink',
		'outline',
	]) {
		assert.equal(core[id], true, id);
	}
	assert.deepEqual(JSON.parse(readFileSync(path.join(vault, '.obsidian', 'daily-notes.json'), 'utf8')), {
		folder: 'Daily',
		format: 'YYYY-MM-DD',
		template: 'Templates/Muse Projects/daily/daily',
	});
	for (const name of ['main.js', 'manifest.json', 'styles.css']) {
		const copied = readFileSync(path.join(vault, '.obsidian', 'plugins', 'muse-projects', name));
		const source = readFileSync(path.join(repoRoot, name));
		assert.equal(copied.equals(source), true, name);
	}
	const org = readFileSync(path.join(vault, 'dev-client', '_org-dev-dev-client.md'), 'utf8');
	assert.match(org, /msprj_org_code: DEV/);
	assert.match(org, /last-period/);
	assert.match(org, /!\[\[Templates\/Muse Projects\/bases\/organization\.base#Projects\]\]/);
	const requirements = readFileSync(
		path.join(vault, 'dev-client', 'product-requirements', '_doc-product-requirements.md'),
		'utf8',
	);
	assert.match(requirements, /msprj_doc_layout: requirements/);
	assert.match(requirements, /!\[\[Templates\/Muse Projects\/bases\/document\.base#Requirements\]\]/);
	const clock = readFileSync(
		path.join(
			vault,
			'dev-client',
			'active-work',
			'active-slice',
			'task-devslice-001-open-clock.md',
		),
		'utf8',
	);
	assert.equal(clock.split('\n').filter((line) => /^ +end:$/.test(line)).length, 1);
	const daily = fixtures.devDailyNote(new Date());
	assert.equal(readFileSync(path.join(vault, daily.path), 'utf8'), daily.content);
	const lab = readFileSync(path.join(vault, 'Lab', 'time-entries-lab.md'), 'utf8');
	const labSource = readFileSync(path.join(repoRoot, 'scripts', 'dev-lab', 'time-entries-lab.md'), 'utf8');
	assert.equal(lab, labSource);
	const base = readFileSync(path.join(vault, 'Lab', 'time-entries-lab.base'));
	const baseSource = readFileSync(path.join(repoRoot, 'scripts', 'dev-lab', 'time-entries-lab.base'));
	assert.equal(base.equals(baseSource), true);
}

function runVault(args: string[]): { status: number | null; stderr: string } {
	const result = spawnSync(process.execPath, [path.join(repoRoot, 'scripts', 'dev-vault.mjs'), ...args], {
		cwd: repoRoot,
		encoding: 'utf8',
	});
	return { status: result.status, stderr: result.stderr };
}

function propertyNames(): Set<string> {
	const names = new Set<string>();
	for (const value of Object.values(constants)) {
		if (typeof value === 'string' && value.startsWith('msprj_')) names.add(value);
	}
	return names;
}

function collectMsprj(value: unknown, out: Set<string>): void {
	if (Array.isArray(value)) {
		for (const item of value) collectMsprj(item, out);
		return;
	}
	if (value !== null && typeof value === 'object') {
		for (const [key, child] of Object.entries(value)) {
			if (key.startsWith('msprj_')) out.add(key);
			collectMsprj(child, out);
		}
	}
}

function assertLinkList(values: unknown[], paths: Set<string>, label: string): void {
	for (const value of values) {
		if (value == null) continue;
		assert.equal(typeof value, 'string', label);
		const text = value as string;
		assert.match(text, /^\[\[[^\]\n]+\]\]$/, label);
		const target = text.slice(2, -2);
		assert.equal(paths.has(target), true, `${label} -> ${target}`);
	}
}

function one(notes: readonly FixtureNote[], field: string, value: string): FixtureNote {
	const found = notes.filter((note) => note.frontmatter[field] === value);
	assert.equal(found.length, 1, `${field}=${value}`);
	const note = found[0];
	if (!note) assert.fail(`${field}=${value}`);
	return note;
}

function ownerPath(note: FixtureNote): string {
	const owner = note.frontmatter.msprj_owner;
	assert.equal(typeof owner, 'string', note.path);
	const text = owner as string;
	assert.match(text, /^\[\[[^\]\n]+\]\]$/);
	return text.slice(2, -2);
}

function timeEntries(note: FixtureNote): Record<string, unknown>[] {
	const raw = note.frontmatter.msprj_tsk_time_entries;
	assert.ok(Array.isArray(raw), note.path);
	return raw as Record<string, unknown>[];
}

function frontmatterText(rendered: string): string {
	assert.equal(rendered.startsWith('---\n'), true);
	const end = rendered.indexOf('\n---\n', 4);
	assert.equal(end > 4, true);
	return rendered.slice(4, end);
}

function repoRootFromBundle(): string {
	const here = path.dirname(fileURLToPath(import.meta.url));
	const candidate = path.resolve(here, '../..');
	if (existsSync(path.join(candidate, 'package.json'))) return candidate;
	return process.cwd();
}

async function loadFixtures(root: string): Promise<FixtureModule> {
	const file = pathToFileURL(path.join(root, 'scripts', 'dev-fixtures.mjs')).href;
	return (await import(file)) as FixtureModule;
}
