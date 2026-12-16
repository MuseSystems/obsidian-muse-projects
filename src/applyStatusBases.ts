import { Notice, TFile, normalizePath, type App } from 'obsidian';
import { enqueueTemplateWork, type TemplateSeedHost } from './seedTemplates';
import { statusApplyNotice, statusBaseApplyNotice, type StatusBaseApplyNotice } from './statusApplyNotice';
import { rewriteActiveProjectsBase, rewriteTaskTodoBase } from './statusBaseRewrite';
import { statusValuesOfType, type StatusValue } from './statusLists';
import { normalizeVaultRelativePath, templatesPathCharacterNotice } from './templateSeedPlan';
import { reportComparisonChanged } from './timeReport';

export interface StatusBaseWriteResult {
	notice: string | null;
	/** False when the templates path is missing or contains a character the bases cannot quote. */
	pathOk: boolean;
}

/**
 * Rewrite task and to-do status comparisons in the installed bases,
 * and the active comparison in `active-projects.base`.
 * Stores the active project values for the active-projects report.
 * Does not change `templateSeeds`. The stored hash stays the shipped hash.
 */
export function applyInstalledStatusBases(host: TemplateSeedHost): Promise<void> {
	return enqueueTemplateWork(host, () => applyNow(host));
}

async function applyNow(host: TemplateSeedHost): Promise<void> {
	const active = statusValuesOfType(host.settings.projectStatuses, 'active');
	const result = await writeInstalledStatusBases(
		host.app,
		host.settings.projectTemplatesPath,
		host.settings.taskTodoStatuses,
		host.settings.projectStatuses,
	);
	if (!result.pathOk) {
		if (result.notice) new Notice(result.notice);
		return;
	}
	const reportChanged = reportComparisonChanged(host.settings.appliedProjectActiveStatuses, active);
	const previous = host.settings.appliedProjectActiveStatuses;
	host.settings.appliedProjectActiveStatuses = active.slice();
	try {
		await host.saveSettings();
	} catch (err) {
		host.settings.appliedProjectActiveStatuses = previous;
		console.error('Muse Projects: save applied project statuses', err);
		if (result.notice) new Notice(result.notice);
		return;
	}
	if (reportChanged) host.refreshTimeReports?.();
	const notice = statusApplyNotice(result.notice, reportChanged);
	if (notice) new Notice(notice);
}

export async function writeInstalledStatusBases(
	app: App,
	templatesPath: string,
	taskTodoList: readonly StatusValue[],
	projectList: readonly StatusValue[],
): Promise<StatusBaseWriteResult> {
	const root = normalizeVaultRelativePath(templatesPath);
	const badPath = templatesPathCharacterNotice(templatesPath);
	if (badPath || !root) {
		return writeResult(
			{
				root: root ?? templatesPath,
				written: 0,
				unchanged: 0,
				failed: 0,
				bases: 0,
				noRoot: !root,
				noFolder: false,
				badPath: badPath && root ? badPath : null,
			},
			false,
		);
	}

	const folder = normalizePath(`${root}/bases`);
	let names: string[] = [];
	try {
		const stat = await app.vault.adapter.stat(folder);
		if (!stat || stat.type !== 'folder') {
			return writeResult(
				{
					root,
					written: 0,
					unchanged: 0,
					failed: 0,
					bases: 0,
					noRoot: false,
					noFolder: true,
					badPath: null,
				},
				true,
			);
		}
		const listed = await app.vault.adapter.list(folder);
		names = listed.files.filter((path) => path.endsWith('.base')).sort();
	} catch (err) {
		console.error('Muse Projects: list bases', err);
		return writeResult(
			{
				root,
				written: 0,
				unchanged: 0,
				failed: 1,
				bases: 0,
				noRoot: false,
				noFolder: false,
				badPath: null,
			},
			true,
		);
	}

	let written = 0;
	let unchanged = 0;
	let failed = 0;
	for (const path of names) {
		try {
			const changed = await rewriteBaseFile(app, path, taskTodoList, projectList);
			if (changed) written += 1;
			else unchanged += 1;
		} catch (err) {
			failed += 1;
			console.error(`Muse Projects: status comparisons ${path}`, err);
		}
	}
	return writeResult(
		{
			root,
			written,
			unchanged,
			failed,
			bases: names.length,
			noRoot: false,
			noFolder: false,
			badPath: null,
		},
		true,
	);
}

function writeResult(args: StatusBaseApplyNotice, pathOk: boolean): StatusBaseWriteResult {
	return { notice: statusBaseApplyNotice(args), pathOk };
}

async function rewriteBaseFile(
	app: App,
	path: string,
	taskTodoList: readonly StatusValue[],
	projectList: readonly StatusValue[],
): Promise<boolean> {
	const normalized = normalizePath(path);
	const rewrite = (content: string) => {
		const taskTodo = rewriteTaskTodoBase(content, taskTodoList);
		if (!isActiveProjectsBase(normalized)) return taskTodo;
		return rewriteActiveProjectsBase(taskTodo, projectList);
	};
	const current = app.vault.getAbstractFileByPath(normalized);
	if (current instanceof TFile) {
		const content = await app.vault.read(current);
		const next = rewrite(content);
		if (next === content) return false;
		await app.vault.modify(current, next);
		return true;
	}
	const stat = await app.vault.adapter.stat(normalized);
	if (stat?.type !== 'file') throw new Error(`${normalized} is not a file.`);
	const content = await app.vault.adapter.read(normalized);
	const next = rewrite(content);
	if (next === content) return false;
	await app.vault.adapter.write(normalized, next);
	return true;
}

function isActiveProjectsBase(filePath: string): boolean {
	const slash = filePath.lastIndexOf('/');
	const name = slash < 0 ? filePath : filePath.slice(slash + 1);
	return name === 'active-projects.base';
}
