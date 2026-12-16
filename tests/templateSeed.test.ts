import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { BUNDLED_TEMPLATES } from '../src/bundledTemplates.gen';
import {
	legacyTemplateNotice,
	normalizeLegacyTemplateNoticeRoots,
} from '../src/legacyTemplateNotice';
import { sha256Hex } from '../src/sha256';
import {
	normalizeStoredTemplateSeed,
	normalizeVaultRelativePath,
	planTemplateSeed,
	renderInstallTokens,
	templateSeedNotice,
	templateSeedRecordsEqual,
	templatesPathCharacterNotice,
	type BundledTemplateFile,
	type TemplateSeedRecord,
} from '../src/templateSeedPlan';

const REQUIRED_TEMPLATES = [
	'README.md',
	'bases/active-projects.base',
	'bases/daily-tasks.base',
	'bases/daily-todos.base',
	'bases/document.base',
	'bases/organization.base',
	'bases/owned.base',
	'bases/project.base',
	'bases/projects.base',
	'bases/stale.base',
	'bases/tasks.base',
	'daily/daily.md',
	'scaffolds/contact/default.md',
	'scaffolds/contract-term/default.md',
	'scaffolds/decision/default.md',
	'scaffolds/document/default/_doc.md',
	'scaffolds/document/default/decisions/decisions.md',
	'scaffolds/document/default/notes/notes.md',
	'scaffolds/document/default/todos/.gitkeep',
	'scaffolds/document/design/_doc.md',
	'scaffolds/document/design/decisions/decisions.md',
	'scaffolds/document/design/features/features.md',
	'scaffolds/document/design/glossary/glossary.md',
	'scaffolds/document/design/modules/modules.md',
	'scaffolds/document/design/notes/notes.md',
	'scaffolds/document/design/todos/.gitkeep',
	'scaffolds/document/guide/_doc.md',
	'scaffolds/document/guide/chapters/chapters.md',
	'scaffolds/document/guide/decisions/decisions.md',
	'scaffolds/document/guide/glossary/glossary.md',
	'scaffolds/document/guide/notes/notes.md',
	'scaffolds/document/guide/todos/.gitkeep',
	'scaffolds/document/msa/_doc.md',
	'scaffolds/document/msa/decisions/decisions.md',
	'scaffolds/document/msa/notes/notes.md',
	'scaffolds/document/msa/schedules/schedules.md',
	'scaffolds/document/msa/terms/terms.md',
	'scaffolds/document/msa/todos/.gitkeep',
	'scaffolds/document/requirements/_doc.md',
	'scaffolds/document/requirements/decisions/decisions.md',
	'scaffolds/document/requirements/glossary/glossary.md',
	'scaffolds/document/requirements/notes/notes.md',
	'scaffolds/document/requirements/questions/questions.md',
	'scaffolds/document/requirements/requirements/requirements.md',
	'scaffolds/document/requirements/todos/.gitkeep',
	'scaffolds/document/statement-of-work/_doc.md',
	'scaffolds/document/statement-of-work/decisions/decisions.md',
	'scaffolds/document/statement-of-work/notes/notes.md',
	'scaffolds/document/statement-of-work/terms/terms.md',
	'scaffolds/document/statement-of-work/todos/.gitkeep',
	'scaffolds/document/test-plan/_doc.md',
	'scaffolds/document/test-plan/cases/cases.md',
	'scaffolds/document/test-plan/decisions/decisions.md',
	'scaffolds/document/test-plan/notes/notes.md',
	'scaffolds/document/test-plan/todos/.gitkeep',
	'scaffolds/feature/default.md',
	'scaffolds/glossary-entry/default.md',
	'scaffolds/module/default.md',
	'scaffolds/organization/client/_org.md',
	'scaffolds/organization/client/communications/communications.md',
	'scaffolds/organization/client/contacts/contacts.md',
	'scaffolds/organization/client/documents/documents.md',
	'scaffolds/organization/client/llm/analysis/.gitkeep',
	'scaffolds/organization/client/llm/brainstorming/.gitkeep',
	'scaffolds/organization/client/llm/functional/.gitkeep',
	'scaffolds/organization/client/llm/llm.md',
	'scaffolds/organization/client/llm/planning/.gitkeep',
	'scaffolds/organization/client/notes/notes.md',
	'scaffolds/organization/client/projects/projects.md',
	'scaffolds/organization/client/todos/.gitkeep',
	'scaffolds/organization/default/_org.md',
	'scaffolds/organization/default/communications/communications.md',
	'scaffolds/organization/default/contacts/contacts.md',
	'scaffolds/organization/default/llm/analysis/.gitkeep',
	'scaffolds/organization/default/llm/brainstorming/.gitkeep',
	'scaffolds/organization/default/llm/functional/.gitkeep',
	'scaffolds/organization/default/llm/llm.md',
	'scaffolds/organization/default/llm/planning/.gitkeep',
	'scaffolds/organization/default/todos/.gitkeep',
	'scaffolds/organization/employer/_org.md',
	'scaffolds/organization/employer/communications/communications.md',
	'scaffolds/organization/employer/contacts/contacts.md',
	'scaffolds/organization/employer/documents/documents.md',
	'scaffolds/organization/employer/llm/analysis/.gitkeep',
	'scaffolds/organization/employer/llm/brainstorming/.gitkeep',
	'scaffolds/organization/employer/llm/functional/.gitkeep',
	'scaffolds/organization/employer/llm/llm.md',
	'scaffolds/organization/employer/llm/planning/.gitkeep',
	'scaffolds/organization/employer/notes/notes.md',
	'scaffolds/organization/employer/projects/projects.md',
	'scaffolds/organization/employer/todos/.gitkeep',
	'scaffolds/project/default/_prj.md',
	'scaffolds/project/default/documents/documents.md',
	'scaffolds/project/default/llm/llm.md',
	'scaffolds/project/default/todos/.gitkeep',
	'scaffolds/project/household/_prj.md',
	'scaffolds/project/household/documents/documents.md',
	'scaffolds/project/household/notes/notes.md',
	'scaffolds/project/self-improvement/_prj.md',
	'scaffolds/project/self-improvement/documents/documents.md',
	'scaffolds/project/self-improvement/notes/notes.md',
	'scaffolds/project/services/_prj.md',
	'scaffolds/project/services/communications/communications.md',
	'scaffolds/project/services/documents/documents.md',
	'scaffolds/project/services/notes/notes.md',
	'scaffolds/project/software/_prj.md',
	'scaffolds/project/software/designs/designs.md',
	'scaffolds/project/software/documentation/documentation.md',
	'scaffolds/project/software/notes/notes.md',
	'scaffolds/project/software/requirements/requirements.md',
	'scaffolds/project/software/test-plans/test-plans.md',
	'scaffolds/question/default.md',
	'scaffolds/requirement/default.md',
	'scaffolds/resource/default.md',
	'scaffolds/task/default.md',
	'scaffolds/test-case/default.md',
	'scaffolds/todo/default.md',
];

function plan(args: {
	bundled: BundledTemplateFile[];
	existing?: Map<string, string>;
	unreadable?: Set<string>;
	records?: Record<string, TemplateSeedRecord>;
	fillMissing?: boolean;
	updateUnmodified?: boolean;
}) {
	return planTemplateSeed({
		bundled: args.bundled,
		existing: args.existing ?? new Map(),
		unreadable: args.unreadable ?? new Set(),
		records: args.records,
		fillMissing: args.fillMissing ?? false,
		updateUnmodified: args.updateUnmodified ?? false,
	});
}

test('sha256 matches node crypto', () => {
	const samples = ['', 'abc', 'a'.repeat(200), 'café — templates'];
	for (const sample of samples) {
		assert.equal(sha256Hex(sample), createHash('sha256').update(sample, 'utf8').digest('hex'));
	}
	assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('templates path rejects the vault root and paths that leave the vault', () => {
	assert.equal(normalizeVaultRelativePath('  _project-templates/ '), '_project-templates');
	assert.equal(normalizeVaultRelativePath('Foo\\Bar'), 'Foo/Bar');
	assert.equal(normalizeVaultRelativePath('Foo//Bar/'), 'Foo/Bar');
	assert.equal(normalizeVaultRelativePath(''), null);
	assert.equal(normalizeVaultRelativePath('/'), null);
	assert.equal(normalizeVaultRelativePath('.'), null);
	assert.equal(normalizeVaultRelativePath('Foo/../Bar'), null);
	assert.equal(normalizeVaultRelativePath('../Foo'), null);
	assert.equal(normalizeVaultRelativePath('C:/vault'), null);
	assert.equal(normalizeVaultRelativePath('todos/.gitkeep'), 'todos/.gitkeep');
});

test('templates path refuses characters that break a wikilink or a quoted filter', () => {
	const notice = 'Templates path cannot contain [ ] # ^ | " \' or \\.';
	assert.equal(templatesPathCharacterNotice(''), null);
	assert.equal(templatesPathCharacterNotice('Templates/Muse Projects'), null);
	assert.equal(templatesPathCharacterNotice('_project-templates'), null);
	assert.equal(templatesPathCharacterNotice('  project-templates  '), null);
	for (const ch of ['[', ']', '#', '^', '|', '"', "'", '\\']) {
		assert.equal(templatesPathCharacterNotice(`Templates/Muse${ch}Projects`), notice, ch);
	}
	assert.equal(templatesPathCharacterNotice('Foo\\Bar'), notice);
	assert.equal(normalizeVaultRelativePath('Foo\\Bar'), 'Foo/Bar');
});

test('install token replacement leaves create-time tokens', () => {
	const root = 'Templates/Muse Projects';
	const raw = [
		'date: {{date:YYYY-MM-DD}}',
		'{{title}}',
		'{{msprj_tsk_code}}',
		'![[{{msprj_templates_path}}/bases/daily-tasks.base#Time]]',
		'- \'!file.inFolder("{{msprj_templates_path}}")\'',
		'{{msprj_templates_path_extra}}',
	].join('\n');
	assert.equal(
		renderInstallTokens(raw, root),
		[
			'date: {{date:YYYY-MM-DD}}',
			'{{title}}',
			'{{msprj_tsk_code}}',
			`![[${root}/bases/daily-tasks.base#Time]]`,
			`- '!file.inFolder("${root}")'`,
			'{{msprj_templates_path_extra}}',
		].join('\n'),
	);
	const plain = 'no token\n';
	assert.equal(renderInstallTokens(plain, root), plain);
});

test('a seed plan hashes the rendered install text', () => {
	const root = 'Templates/Muse Projects';
	const raw = 'note {{title}}\n![[{{msprj_templates_path}}/bases/daily-tasks.base#Time]]\n';
	const plain = '# unchanged\n';
	const renderedDaily = renderInstallTokens(raw, root);
	const result = plan({
		bundled: [
			{ path: 'daily/daily.md', content: renderedDaily },
			{ path: 'scaffolds/task/default.md', content: renderInstallTokens(plain, root) },
		],
	});
	const daily = result.writes.find((write) => write.path === 'daily/daily.md');
	assert.equal(daily?.content, `note {{title}}\n![[${root}/bases/daily-tasks.base#Time]]\n`);
	assert.equal(daily?.content.includes('{{title}}'), true);
	assert.equal(daily?.content.includes('{{msprj_templates_path}}'), false);
	const dailyRecord = result.files['daily/daily.md'];
	assert.equal(dailyRecord?.state === 'seeded' ? dailyRecord.hash : '', sha256Hex(renderedDaily));
	const task = result.files['scaffolds/task/default.md'];
	assert.equal(task?.state === 'seeded' ? task.hash : '', sha256Hex(plain));

	const next = renderInstallTokens(raw, 'Other/Templates');
	const updated = plan({
		bundled: [{ path: 'daily/daily.md', content: next }],
		existing: new Map([['daily/daily.md', renderedDaily]]),
		records: result.files,
		updateUnmodified: true,
	});
	assert.deepEqual(updated.writes, [{ path: 'daily/daily.md', content: next, kind: 'update' }]);
	const nextRecord = updated.files['daily/daily.md'];
	assert.equal(nextRecord?.state === 'seeded' ? nextRecord.hash : '', sha256Hex(next));
});

test('stored seed records keep a seeded hash and a preexisting file', () => {
	const hash = 'a'.repeat(64);
	const stored = normalizeStoredTemplateSeed({
		updateInstalledTemplates: 'yes',
		templateInstallDeclined: true,
		templateSeeds: {
			'../etc': { 'a.md': { state: 'seeded', hash } },
			Templates: {
				'task/default.md': { state: 'seeded', hash: 'ab' },
				'todo/default.md': { state: 'seeded', hash },
				'nope.md': { state: 'other' },
				'keep.md': { state: 'preexisting', hash: 'ignored' },
			},
		},
	});
	assert.equal(stored.updateInstalledTemplates, false);
	assert.equal(stored.templateInstallDeclined, true);
	assert.deepEqual(stored.templateSeeds, {
		Templates: {
			'keep.md': { state: 'preexisting' },
			'todo/default.md': { state: 'seeded', hash },
		},
	});
});

test('a new folder receives every bundled file', () => {
	const result = plan({
		bundled: [
			{ path: 'task/default.md', content: 'task' },
			{ path: 'todo/default.md', content: 'todo' },
		],
	});
	assert.deepEqual(
		result.writes.map((write) => write.path),
		['task/default.md', 'todo/default.md'],
	);
	assert.equal(result.writes.every((write) => write.kind === 'create'), true);
	assert.equal(result.files['task/default.md']?.state, 'seeded');
	const task = result.files['task/default.md'];
	assert.equal(task?.state === 'seeded' ? task.hash : '', sha256Hex('task'));
});

test('a file already in the folder is preexisting and stays', () => {
	const result = plan({
		bundled: [{ path: 'task/default.md', content: 'shipped' }],
		existing: new Map([['task/default.md', 'mine']]),
		fillMissing: true,
		updateUnmodified: true,
	});
	assert.deepEqual(result.writes, []);
	assert.deepEqual(result.files['task/default.md'], { state: 'preexisting' });
});

test('a file that already matches the shipped copy can be updated later', () => {
	const first = plan({
		bundled: [{ path: 'task/default.md', content: 'shipped' }],
		existing: new Map([['task/default.md', 'shipped']]),
		updateUnmodified: true,
	});
	assert.deepEqual(first.writes, []);
	const recorded = first.files['task/default.md'];
	assert.equal(recorded?.state === 'seeded' ? recorded.hash : '', sha256Hex('shipped'));

	const next = plan({
		bundled: [{ path: 'task/default.md', content: 'shipped-2' }],
		existing: new Map([['task/default.md', 'shipped']]),
		records: first.files,
		updateUnmodified: true,
	});
	assert.deepEqual(next.writes, [{ path: 'task/default.md', content: 'shipped-2', kind: 'update' }]);
});

test('a removed file stays removed until install fills it', () => {
	const hash = sha256Hex('shipped');
	const records = { 'task/default.md': { state: 'seeded' as const, hash } };
	const quiet = plan({
		bundled: [{ path: 'task/default.md', content: 'shipped' }],
		records,
	});
	assert.deepEqual(quiet.writes, []);
	assert.equal(templateSeedRecordsEqual(records, quiet.files), true);

	const filled = plan({
		bundled: [{ path: 'task/default.md', content: 'shipped again' }],
		records,
		fillMissing: true,
	});
	assert.equal(filled.writes[0]?.kind, 'create');
	assert.equal(filled.writes[0]?.content, 'shipped again');
});

test('update replaces an unmodified seeded file and leaves an edit', () => {
	const original = 'alpha';
	const records = {
		'a.md': { state: 'seeded' as const, hash: sha256Hex(original) },
		'b.md': { state: 'seeded' as const, hash: sha256Hex(original) },
		'old.md': { state: 'preexisting' as const },
	};
	const bundled = [
		{ path: 'a.md', content: 'beta' },
		{ path: 'b.md', content: 'beta' },
	];
	const existing = new Map([
		['a.md', original],
		['b.md', 'edited'],
	]);
	const held = plan({ bundled, existing, records, updateUnmodified: false });
	assert.deepEqual(held.writes, []);
	assert.deepEqual(held.keptEdits, ['b.md']);

	const updated = plan({ bundled, existing, records, updateUnmodified: true });
	assert.deepEqual(updated.writes, [{ path: 'a.md', content: 'beta', kind: 'update' }]);
	assert.deepEqual(updated.keptEdits, ['b.md']);
	const a = updated.files['a.md'];
	assert.equal(a?.state === 'seeded' ? a.hash : '', sha256Hex('beta'));
	const b = updated.files['b.md'];
	assert.equal(b?.state === 'seeded' ? b.hash : '', sha256Hex(original));
	assert.deepEqual(updated.files['old.md'], { state: 'preexisting' });
});

test('an unreadable file is left out of the records', () => {
	const result = plan({
		bundled: [{ path: 'task/default.md', content: 'task' }],
		unreadable: new Set(['task/default.md']),
	});
	assert.deepEqual(result.writes, []);
	assert.equal(result.files['task/default.md'], undefined);
});

test('template seed notices stay quiet when a startup pass changes nothing', () => {
	assert.equal(
		templateSeedNotice({
			root: '_project-templates',
			creates: 0,
			updates: 0,
			keptEdits: 0,
			failed: 0,
			report: 'silent',
		}),
		null,
	);
	assert.equal(
		templateSeedNotice({
			root: '_project-templates',
			creates: 2,
			updates: 1,
			keptEdits: 1,
			failed: 0,
			report: 'silent',
		}),
		'Installed 2 template files in _project-templates. Updated 1 template file in _project-templates. Left 1 edited template file in place.',
	);
	assert.equal(
		templateSeedNotice({
			root: 'Templates',
			creates: 0,
			updates: 0,
			keptEdits: 0,
			failed: 0,
			report: 'install',
		}),
		'No template files were written into Templates.',
	);
	assert.equal(
		templateSeedNotice({
			root: 'Templates',
			creates: 0,
			updates: 0,
			keptEdits: 0,
			failed: 0,
			report: 'update',
		}),
		'No template files were replaced in Templates.',
	);
});

test('bundled templates match templates/ and include the starting set', () => {
	const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
	const onDisk = readTemplates(path.join(pluginRoot, 'templates'));
	assert.deepEqual(
		BUNDLED_TEMPLATES.map((file) => file.path),
		onDisk.map((file) => file.path),
	);
	assert.deepEqual(
		BUNDLED_TEMPLATES.map((file) => file.content),
		onDisk.map((file) => file.content),
	);
	const paths = new Set(BUNDLED_TEMPLATES.map((file) => file.path));
	for (const required of REQUIRED_TEMPLATES) {
		assert.equal(paths.has(required), true, required);
	}
	const readme = BUNDLED_TEMPLATES.find((file) => file.path === 'README.md');
	assert.equal(readme?.content.startsWith('# Muse templates\n'), true);
	assert.equal(readme?.content.includes('(lab)'), false);
	assert.equal(readme?.content.includes('scaffolds/'), true);
	assert.equal(readme?.content.includes('bases/'), true);
	assert.equal(readme?.content.includes('daily/'), true);
	assert.equal(readme?.content.includes('{{msprj_templates_path}}'), true);
	const root = 'Templates/Muse Projects';
	for (const rel of ['bases/active-projects.base', 'bases/daily-tasks.base', 'bases/daily-todos.base']) {
		const base = BUNDLED_TEMPLATES.find((file) => file.path === rel);
		assert.equal(base?.content.includes('- \'!file.inFolder("{{msprj_templates_path}}")\''), true, rel);
		assert.equal(base?.content.includes('_project-templates'), false, rel);
		const rendered = renderInstallTokens(base?.content ?? '', root);
		const parsed = parse(rendered) as { filters?: { and?: unknown[] } };
		assert.equal(parsed.filters?.and?.includes(`!file.inFolder("${root}")`), true, rel);
		assert.equal(rendered.includes('{{msprj_templates_path}}'), false, rel);
	}
	const daily = BUNDLED_TEMPLATES.find((file) => file.path === 'daily/daily.md');
	assert.equal(daily?.content.includes('date: "{{date:YYYY-MM-DD}}"'), true);
	assert.equal(daily?.content.includes('![[{{msprj_templates_path}}/bases/daily-tasks.base#Time]]'), true);
	const installed = renderInstallTokens(daily?.content ?? '', root);
	assert.equal(installed.includes(`![[${root}/bases/daily-tasks.base#Time]]`), true);
	assert.equal(installed.includes('date: "{{date:YYYY-MM-DD}}"'), true);
	assert.equal(installed.includes('{{msprj_templates_path}}'), false);
	const taskTemplate = BUNDLED_TEMPLATES.find((file) => file.path === 'scaffolds/task/default.md');
	assert.equal(taskTemplate?.content.includes('msprj_tsk_billable: "{{msprj_tsk_billable}}"'), true);
	assert.equal(taskTemplate?.content.includes('\nmsprj_tsk_billable: {{'), false);
	const dailyRecord = plan({
		bundled: [{ path: 'daily/daily.md', content: installed }],
	}).files['daily/daily.md'];
	assert.equal(dailyRecord?.state === 'seeded' ? dailyRecord.hash : '', sha256Hex(installed));
	const org = BUNDLED_TEMPLATES.find((file) => file.path === 'scaffolds/organization/default/_org.md');
	assert.equal(org?.content.includes('msprj_archetype: organization'), true);
	const keep = BUNDLED_TEMPLATES.find(
		(file) => file.path === 'scaffolds/organization/default/todos/.gitkeep',
	);
	assert.equal(keep?.content, '');
});

test('a root with scaffolds and old archetype folders is named once', () => {
	const children = ['task', 'notes', 'scaffolds', 'organization'];
	const first = legacyTemplateNotice({
		root: 'Templates/Muse Projects/',
		childNames: children,
		shownRoots: ['zeta', 'not a path/../x'],
	});
	assert.equal(
		first.notice,
		'No longer read: organization, task. Create reads scaffolds/.',
	);
	assert.deepEqual(first.shownRoots, ['Templates/Muse Projects', 'zeta']);
	const again = legacyTemplateNotice({
		root: 'Templates\\Muse Projects',
		childNames: children,
		shownRoots: first.shownRoots,
	});
	assert.equal(again.notice, null);
	assert.deepEqual(again.shownRoots, ['Templates/Muse Projects', 'zeta']);
});

test('the old-folder notice waits until scaffolds exists and an old folder is present', () => {
	assert.equal(
		legacyTemplateNotice({
			root: 'Templates',
			childNames: ['organization', 'task'],
			shownRoots: [],
		}).notice,
		null,
	);
	assert.equal(
		legacyTemplateNotice({
			root: 'Templates',
			childNames: ['scaffolds'],
			shownRoots: [],
		}).notice,
		null,
	);
	assert.equal(
		legacyTemplateNotice({
			root: '',
			childNames: ['scaffolds', 'task'],
			shownRoots: [],
		}).notice,
		null,
	);
	assert.deepEqual(
		normalizeLegacyTemplateNoticeRoots([' Templates/A/ ', 'Templates/A', '', 1, null]),
		['Templates/A'],
	);
});

test('landing bases list the embedding note folder and layouts embed them', () => {
	const root = 'Templates/Muse Projects';
	const expected: Record<string, string[]> = {
		'bases/organization.base': [
			'Projects',
			'Child organizations',
			'Documents',
			'Contacts and resources',
			'Open to-dos',
		],
		'bases/project.base': [
			'Tasks',
			'Open tasks',
			'Sub-projects',
			'Documents',
			'Open to-dos',
			'Blocked',
		],
		'bases/document.base': [
			'Contents',
			'Features',
			'Modules',
			'Requirements',
			'Questions',
			'Test cases',
			'Contract terms',
			'Glossary',
			'Decisions',
			'Open to-dos',
		],
	};
	for (const [rel, views] of Object.entries(expected)) {
		const base = BUNDLED_TEMPLATES.find((file) => file.path === rel);
		assert.equal(base?.content.includes('file.inFolder(this.file.folder)'), true, rel);
		assert.equal(base?.content.includes('file.path != this.file.path'), true, rel);
		assert.equal(base?.content.includes('- \'!file.inFolder("{{msprj_templates_path}}")\''), true, rel);
		const rendered = renderInstallTokens(base?.content ?? '', root);
		const parsed = parse(rendered) as {
			filters?: { and?: unknown[] };
			views?: { name?: string }[];
		};
		assert.equal(parsed.filters?.and?.includes('file.inFolder(this.file.folder)'), true, rel);
		assert.equal(parsed.filters?.and?.includes('file.path != this.file.path'), true, rel);
		assert.equal(parsed.filters?.and?.includes(`!file.inFolder("${root}")`), true, rel);
		assert.equal(rendered.includes('{{msprj_templates_path}}'), false, rel);
		assert.deepEqual(
			parsed.views?.map((view) => view.name),
			views,
			rel,
		);
	}

	const embeds: Record<string, string[]> = {
		'scaffolds/organization/client/_org.md': [
			'organization.base#Projects',
			'organization.base#Documents',
			'organization.base#Contacts and resources',
			'organization.base#Open to-dos',
		],
		'scaffolds/organization/employer/_org.md': [
			'organization.base#Projects',
			'organization.base#Open to-dos',
		],
		'scaffolds/organization/default/_org.md': [
			'organization.base#Contacts and resources',
			'organization.base#Open to-dos',
		],
		'scaffolds/project/default/_prj.md': [
			'project.base#Tasks',
			'project.base#Sub-projects',
			'project.base#Documents',
			'project.base#Open to-dos',
		],
		'scaffolds/project/software/_prj.md': ['project.base#Tasks'],
		'scaffolds/document/default/_doc.md': [
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/design/_doc.md': [
			'document.base#Modules',
			'document.base#Features',
			'document.base#Glossary',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/requirements/_doc.md': [
			'document.base#Requirements',
			'document.base#Questions',
			'document.base#Glossary',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/test-plan/_doc.md': [
			'document.base#Test cases',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/guide/_doc.md': [
			'document.base#Glossary',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/msa/_doc.md': [
			'document.base#Contract terms',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
		'scaffolds/document/statement-of-work/_doc.md': [
			'document.base#Contract terms',
			'document.base#Decisions',
			'document.base#Open to-dos',
		],
	};
	for (const [rel, fragments] of Object.entries(embeds)) {
		const file = BUNDLED_TEMPLATES.find((entry) => entry.path === rel);
		assert.equal(file?.content.includes('msprj_doc_layout') === rel.includes('/document/'), true, rel);
		for (const fragment of fragments) {
			assert.equal(
				file?.content.includes(`![[{{msprj_templates_path}}/bases/${fragment}]]`),
				true,
				`${rel} ${fragment}`,
			);
		}
	}
	const orgDefault = BUNDLED_TEMPLATES.find(
		(file) => file.path === 'scaffolds/organization/default/_org.md',
	);
	assert.equal(orgDefault?.content.includes('organization.base#Projects'), false);
	const client = BUNDLED_TEMPLATES.find(
		(file) => file.path === 'scaffolds/organization/client/_org.md',
	);
	const projectsAt = client?.content.indexOf('organization.base#Projects') ?? -1;
	const reportAt = client?.content.indexOf('msprj-time-report') ?? -1;
	assert.equal(projectsAt >= 0 && reportAt > projectsAt, true);
});

test('catalog bases list the vault and are not embedded', () => {
	const root = 'Templates/Muse Projects';
	const tasks = BUNDLED_TEMPLATES.find((file) => file.path === 'bases/tasks.base');
	const projects = BUNDLED_TEMPLATES.find((file) => file.path === 'bases/projects.base');
	const landing = BUNDLED_TEMPLATES.find((file) => file.path === 'bases/project.base');
	assert.equal(tasks?.content.includes('this.'), false);
	assert.equal(projects?.content.includes('this.'), false);
	assert.equal(tasks?.content.includes('(today() + "7 days")'), true);
	assert.equal(tasks?.content.includes('formula.noteStatus != "blocked"'), true);
	const readme = BUNDLED_TEMPLATES.find((file) => file.path === 'README.md');
	assert.equal(readme?.content.includes('bases/tasks.base'), true);
	assert.equal(readme?.content.includes('bases/projects.base'), true);
	assert.equal(readme?.content.includes('bases/stale.base'), true);
	for (const file of BUNDLED_TEMPLATES) {
		if (!file.path.startsWith('scaffolds/') && file.path !== 'daily/daily.md') continue;
		assert.equal(file.content.includes('bases/tasks.base'), false, file.path);
		assert.equal(file.content.includes('bases/projects.base'), false, file.path);
		assert.equal(file.content.includes('bases/stale.base'), false, file.path);
	}

	const stale = BUNDLED_TEMPLATES.find((file) => file.path === 'bases/stale.base');
	assert.equal(stale?.content.includes('this.'), false);
	assert.equal(stale?.content.includes('file.backlinks'), true);
	assert.equal((stale?.content ?? '').includes('{{msprj_templates_path}}'), true);
	const staleParsed = parse(renderInstallTokens(stale?.content ?? '', root)) as {
		filters?: { and?: unknown[] };
		views?: {
			name?: string;
			type?: string;
			groupBy?: { property?: string; direction?: string };
		}[];
	};
	assert.deepEqual(
		staleParsed.views?.map((view) => view.name),
		['Open to-dos on closed tasks', 'Stale open tasks', 'Scheduled or due over 14 days'],
	);
	assert.equal(
		staleParsed.views?.every((view) => view.type === 'msprj-task-cards'),
		true,
	);
	assert.equal(staleParsed.views?.[0]?.groupBy, undefined);
	const statusGroup = { property: 'formula.noteStatus', direction: 'ASC' };
	assert.deepEqual(staleParsed.views?.[1]?.groupBy, statusGroup);
	assert.deepEqual(staleParsed.views?.[2]?.groupBy, statusGroup);
	assert.equal(staleParsed.filters?.and?.includes(`!file.inFolder("${root}")`), true);

	const tasksParsed = parse(renderInstallTokens(tasks?.content ?? '', root)) as {
		filters?: { and?: unknown[] };
		formulas?: Record<string, string>;
		views?: { name?: string; type?: string }[];
	};
	const landingParsed = parse(landing?.content ?? '') as {
		formulas?: Record<string, string>;
	};
	assert.equal(
		tasksParsed.formulas?.isDependencyBlocked,
		landingParsed.formulas?.isDependencyBlocked,
	);
	assert.deepEqual(
		tasksParsed.views?.map((view) => view.name),
		['Today', 'Overdue', 'This week', 'Unscheduled', 'Not blocked', 'All open'],
	);
	assert.equal(
		tasksParsed.views?.every((view) => view.type === 'msprj-task-cards'),
		true,
	);
	const taskOr = (tasksParsed.filters?.and ?? []).find(
		(entry): entry is { or: unknown } =>
			typeof entry === 'object' && entry !== null && 'or' in entry,
	);
	assert.deepEqual(taskOr?.or, ['msprj_archetype == "task"', 'msprj_archetype == "todo"']);
	assert.equal(
		tasksParsed.filters?.and?.includes(`!file.inFolder("${root}")`),
		true,
	);
	assert.equal((tasks?.content ?? '').includes('{{msprj_templates_path}}'), true);
	assert.equal(renderInstallTokens(tasks?.content ?? '', root).includes('{{msprj_templates_path}}'), false);

	const projectsParsed = parse(renderInstallTokens(projects?.content ?? '', root)) as {
		filters?: { and?: unknown[] };
		views?: {
			name?: string;
			type?: string;
			groupBy?: { property?: string; direction?: string };
			sort?: { property?: string; direction?: string }[];
		}[];
	};
	assert.equal(projectsParsed.filters?.and?.includes('msprj_archetype == "project"'), true);
	assert.equal(projectsParsed.filters?.and?.includes(`!file.inFolder("${root}")`), true);
	assert.equal(projectsParsed.views?.length, 1);
	assert.equal(projectsParsed.views?.[0]?.name, 'All projects');
	assert.equal(projectsParsed.views?.[0]?.type, 'table');
	assert.deepEqual(projectsParsed.views?.[0]?.groupBy, {
		property: 'msprj_prj_status',
		direction: 'ASC',
	});
	assert.equal(projectsParsed.views?.[0]?.sort?.[0]?.property, 'msprj_prj_org');
	assert.equal(projectsParsed.views?.[0]?.sort?.[1]?.property, 'msprj_prj_code');
});

test('every base that defines isDependencyBlocked uses the same formula', () => {
	const formulas = new Map<string, string>();
	for (const file of BUNDLED_TEMPLATES) {
		if (!file.path.endsWith('.base')) continue;
		const parsed = parse(renderInstallTokens(file.content, 'Templates')) as {
			formulas?: Record<string, unknown>;
		};
		const formula = parsed.formulas?.isDependencyBlocked;
		if (typeof formula === 'string') formulas.set(file.path, formula);
	}
	assert.deepEqual([...formulas.keys()].sort(), [
		'bases/daily-todos.base',
		'bases/project.base',
		'bases/tasks.base',
	]);
	assert.equal(new Set(formulas.values()).size, 1);
});

test('owned.base lists to-dos by owner and the task scaffold embeds it', () => {
	const root = 'Templates/Muse Projects';
	const owned = BUNDLED_TEMPLATES.find((file) => file.path === 'bases/owned.base');
	assert.equal(owned?.content.includes('file.inFolder(this.file.folder)'), false);
	assert.equal(owned?.content.includes('formula.ownerFile.path == this.file.path'), true);
	assert.equal(owned?.content.includes('.replace(/#.*$/, "")'), true);
	assert.equal(owned?.content.includes('- \'!file.inFolder("{{msprj_templates_path}}")\''), true);
	const parsed = parse(renderInstallTokens(owned?.content ?? '', root)) as {
		filters?: { and?: string[] };
		formulas?: { ownerFile?: string; noteStatus?: string };
		views?: {
			name?: string;
			type?: string;
			filters?: { and?: string[] };
			groupBy?: { property?: string; direction?: string };
			sort?: { property?: string; direction?: string }[];
		}[];
	};
	assert.equal(
		parsed.filters?.and?.includes('formula.ownerFile != null && formula.ownerFile.path == this.file.path'),
		true,
	);
	assert.equal(parsed.filters?.and?.includes(`!file.inFolder("${root}")`), true);
	assert.equal(parsed.formulas?.ownerFile?.includes('#.*$'), true);
	assert.equal(parsed.views?.length, 1);
	assert.equal(parsed.views?.[0]?.name, 'Open to-dos');
	assert.equal(parsed.views?.[0]?.type, 'msprj-task-cards');
	assert.deepEqual(parsed.views?.[0]?.filters?.and, [
		'msprj_archetype == "todo"',
		'formula.noteStatus != "done"',
		'formula.noteStatus != "cancelled"',
	]);
	assert.deepEqual(parsed.views?.[0]?.groupBy, {
		property: 'formula.noteStatus',
		direction: 'ASC',
	});
	assert.equal(parsed.views?.[0]?.sort?.[0]?.property, 'formula.noteStatus');
	assert.equal(parsed.views?.[0]?.sort?.[1]?.property, 'formula.noteCode');
	const task = BUNDLED_TEMPLATES.find((file) => file.path === 'scaffolds/task/default.md');
	assert.equal(
		task?.content.includes('![[{{msprj_templates_path}}/bases/owned.base#Open to-dos]]'),
		true,
	);
	assert.equal(task?.content.includes('## Open to-dos'), true);
	const rendered = renderInstallTokens(task?.content ?? '', root);
	assert.equal(rendered.includes(`![[${root}/bases/owned.base#Open to-dos]]`), true);
	assert.equal(rendered.includes('{{msprj_templates_path}}'), false);
});

function readTemplates(dir: string, prefix = ''): { path: string; content: string }[] {
	const files: { path: string; content: string }[] = [];
	for (const name of readdirSync(dir)) {
		if (name === '.DS_Store' || (name.startsWith('.') && name !== '.gitkeep') || name.endsWith('~')) {
			continue;
		}
		const full = path.join(dir, name);
		const rel = prefix ? `${prefix}/${name}` : name;
		if (statSync(full).isDirectory()) {
			files.push(...readTemplates(full, rel));
			continue;
		}
		files.push({ path: rel, content: readFileSync(full, 'utf8') });
	}
	files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
	return files;
}
