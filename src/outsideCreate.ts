import { Notice, TFile, normalizePath } from 'obsidian';
import {
	MSPRJ_ARCHETYPE_TASK,
	MSPRJ_PRJ_CODE,
	MSPRJ_TDO_CODE,
	MSPRJ_TSK_CODE,
} from './constants';
import { CreateTaskError, createTaskNote } from './createTask';
import { CreateTodoError, createTodoNote } from './createTodo';
import { SCHEDULED_DATE_NOTICE, resolveCalendarDate, todayLocalISODate } from './dates';
import { folderByPath } from './folderSuggest';
import type MuseProjectsPlugin from './main';
import {
	inheritedTaskTemplateStem,
	listNoteTemplateFiles,
	selectableTemplateStems,
	type TemplateSelection,
} from './noteTemplates';
import { allocateTodoNumber, todoFlowContextFromFolder, todoFlowContextFromNote } from './newTodoFlow';
import { isUnderTemplatesPath, listProjectNotes } from './projectIndex';
import { projectNoteFromFile, type ResolvedProject } from './projectResolve';
import { normalizeProjectCode } from './slug';

export interface OutsideCreateResult {
	ok: boolean;
	message: string;
	path?: string;
	code?: string;
}

type ProjectLookup =
	| { ok: true; project: ResolvedProject }
	| { ok: false; message: string };

function textParam(params: Record<string, string | undefined>, key: string): string | undefined {
	const value = params[key];
	return typeof value === 'string' ? value : undefined;
}

function markdownFile(plugin: MuseProjectsPlugin, raw: string): TFile | null {
	const text = raw.trim();
	if (!text) return null;
	const direct = plugin.app.vault.getAbstractFileByPath(normalizePath(text));
	if (direct instanceof TFile) return direct;
	if (!text.toLowerCase().endsWith('.md')) {
		const withExt = plugin.app.vault.getAbstractFileByPath(normalizePath(`${text}.md`));
		if (withExt instanceof TFile) return withExt;
	}
	return null;
}

function folderPathFromParam(raw: string): string {
	const trimmed = raw.trim().replace(/^\/+/, '');
	if (!trimmed || raw.trim() === '/') return '';
	return trimmed;
}

function scheduledFromParam(
	raw: string | undefined,
): { ok: true; value: string | null } | { ok: false; message: string } {
	if (raw === undefined) return { ok: true, value: todayLocalISODate() };
	const text = raw.trim();
	if (!text) return { ok: true, value: null };
	const resolved = resolveCalendarDate(text);
	if (!resolved) return { ok: false, message: SCHEDULED_DATE_NOTICE };
	return { ok: true, value: resolved };
}

function todoTemplate(stem: string | undefined): TemplateSelection {
	const named = stem?.trim() ?? '';
	return named ? { kind: 'named', stem: named } : { kind: 'vault-default' };
}

function taskTemplate(
	plugin: MuseProjectsPlugin,
	project: ResolvedProject,
	stem: string | undefined,
): TemplateSelection {
	const named = stem?.trim() ?? '';
	if (named) return { kind: 'named', stem: named };
	const templatesPath = plugin.settings.projectTemplatesPath;
	const choices = selectableTemplateStems(
		listNoteTemplateFiles(plugin.app, templatesPath, MSPRJ_ARCHETYPE_TASK),
	);
	if (choices.length === 0) {
		return {
			kind: 'inherit',
			inheritedStem: inheritedTaskTemplateStem(plugin.app, project.file, templatesPath),
		};
	}
	return { kind: 'vault-default' };
}

function billableFromParam(
	raw: string | undefined,
	project: ResolvedProject,
): { ok: true; value: boolean } | { ok: false; message: string } {
	if (raw === undefined || !raw.trim()) {
		if (project.billable === null) {
			return { ok: false, message: 'Billable is required — choose Billable or Non-billable.' };
		}
		return { ok: true, value: project.billable };
	}
	const text = raw.trim().toLowerCase();
	if (text === 'true' || text === 'billable') return { ok: true, value: true };
	if (text === 'false' || text === 'non-billable' || text === 'nonbillable') {
		return { ok: true, value: false };
	}
	return { ok: false, message: 'Billable must be true or false.' };
}

function projectsWithCode(
	plugin: MuseProjectsPlugin,
	code: string,
	templatesPath: string,
): ResolvedProject[] {
	const target = normalizeProjectCode(code);
	if (!target) return [];
	const found: ResolvedProject[] = [];
	for (const file of listProjectNotes(plugin.app, templatesPath)) {
		const existing = plugin.app.metadataCache.getFileCache(file)?.frontmatter?.[MSPRJ_PRJ_CODE];
		if (typeof existing !== 'string') continue;
		if (normalizeProjectCode(existing) !== target) continue;
		const project = projectNoteFromFile(plugin.app, file, templatesPath);
		if (project) found.push(project);
	}
	return found;
}

function resolveProject(plugin: MuseProjectsPlugin, raw: string | undefined): ProjectLookup {
	const text = raw?.trim() ?? '';
	if (!text) return { ok: false, message: 'Project is required.' };
	const templatesPath = plugin.settings.projectTemplatesPath;
	const file = markdownFile(plugin, text);
	if (file) {
		const project = projectNoteFromFile(plugin.app, file, templatesPath);
		if (!project) return { ok: false, message: 'Project is required.' };
		return { ok: true, project };
	}
	const matches = projectsWithCode(plugin, text, templatesPath);
	if (matches.length > 1) return { ok: false, message: 'Project code is not unique.' };
	if (matches.length === 1 && matches[0]) return { ok: true, project: matches[0] };
	return { ok: false, message: 'Project is required.' };
}

async function codeOf(plugin: MuseProjectsPlugin, file: TFile, key: string): Promise<string> {
	const cached = plugin.app.metadataCache.getFileCache(file)?.frontmatter?.[key];
	if (typeof cached === 'string' && cached.trim()) return cached.trim();
	const text = await plugin.app.vault.read(file);
	const match = new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(text);
	if (!match?.[1]) return '';
	return match[1].trim().replace(/^["']|["']$/g, '');
}

export async function createTodoOutside(
	plugin: MuseProjectsPlugin,
	params: Record<string, string | undefined>,
): Promise<OutsideCreateResult> {
	const title = textParam(params, 'title')?.trim() ?? '';
	if (!title) return { ok: false, message: 'To-do title is required.' };
	const scheduled = scheduledFromParam(textParam(params, 'scheduled'));
	if (!scheduled.ok) return { ok: false, message: scheduled.message };

	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	const ownerRaw = textParam(params, 'owner')?.trim() ?? '';
	const folderRaw = textParam(params, 'folder');
	let owner: TFile | null = null;
	let folderPath: string | null = null;

	if (ownerRaw) {
		const ownerFile = markdownFile(plugin, ownerRaw);
		if (!ownerFile) return { ok: false, message: `Owner note not found: ${ownerRaw}` };
		const context = todoFlowContextFromNote(plugin.app, ownerFile, templatesPath);
		owner = context.owner;
		folderPath = context.folder ? (context.folder.path === '/' ? '' : context.folder.path) : null;
	}

	if (folderRaw !== undefined) {
		folderPath = folderPathFromParam(folderRaw);
		if (!ownerRaw) {
			const folder = folderByPath(plugin.app, folderPath);
			if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
			const context = todoFlowContextFromFolder(plugin.app, folder, templatesPath);
			owner = context.owner;
		}
	}

	if (folderPath === null) return { ok: false, message: 'Folder is required.' };
	const folder = folderByPath(plugin.app, folderPath);
	if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
	if (isUnderTemplatesPath(folder.path, templatesPath)) {
		return { ok: false, message: 'Choose a folder in the vault.' };
	}

	try {
		const file = await createTodoNote(
			plugin.app,
			{
				title,
				scheduled: scheduled.value,
				owner,
				folder,
				noteTemplate: todoTemplate(textParam(params, 'template')),
				allocateNumber: () => allocateTodoNumber(plugin),
			},
			templatesPath,
		);
		await plugin.app.workspace.getLeaf(false).openFile(file);
		const code = await codeOf(plugin, file, MSPRJ_TDO_CODE);
		return {
			ok: true,
			message: `Created to-do ${file.basename}`,
			path: file.path,
			code,
		};
	} catch (err) {
		const message =
			err instanceof CreateTodoError
				? err.message
				: err instanceof Error
					? err.message
					: String(err);
		console.error('Muse Projects: outside to-do create failed', err);
		return { ok: false, message };
	}
}

export async function createTaskOutside(
	plugin: MuseProjectsPlugin,
	params: Record<string, string | undefined>,
): Promise<OutsideCreateResult> {
	const title = textParam(params, 'title')?.trim() ?? '';
	if (!title) return { ok: false, message: 'Task title is required.' };
	const resolved = resolveProject(plugin, textParam(params, 'project'));
	if (!resolved.ok) return { ok: false, message: resolved.message };
	const project = resolved.project;
	const billable = billableFromParam(textParam(params, 'billable'), project);
	if (!billable.ok) return { ok: false, message: billable.message };
	const scheduled = scheduledFromParam(textParam(params, 'scheduled'));
	if (!scheduled.ok) return { ok: false, message: scheduled.message };

	try {
		const file = await createTaskNote(
			plugin.app,
			project,
			{
				title,
				scheduled: scheduled.value,
				billable: billable.value,
				noteTemplate: taskTemplate(plugin, project, textParam(params, 'template')),
			},
			plugin.settings.projectTemplatesPath.trim(),
		);
		await plugin.app.workspace.getLeaf(false).openFile(file);
		const code = await codeOf(plugin, file, MSPRJ_TSK_CODE);
		return {
			ok: true,
			message: `Created task ${file.basename}`,
			path: file.path,
			code,
		};
	} catch (err) {
		const message =
			err instanceof CreateTaskError
				? err.message
				: err instanceof Error
					? err.message
					: String(err);
		console.error('Muse Projects: outside task create failed', err);
		return { ok: false, message };
	}
}

function resultText(result: OutsideCreateResult): string {
	if (!result.ok) return result.message;
	const code = result.code ? ` ${result.code}` : '';
	return `${result.message}${code}${result.path ? ` ${result.path}` : ''}`;
}

function requestedAction(params: Record<string, string | undefined>): string {
	const named = textParam(params, 'do')?.trim() || textParam(params, 'command')?.trim() || '';
	if (named) return named;
	const action = textParam(params, 'action')?.trim() ?? '';
	if (action === 'new-todo' || action === 'new-task') return action;
	return '';
}

async function runOutsideAction(
	plugin: MuseProjectsPlugin,
	action: string,
	params: Record<string, string | undefined>,
): Promise<OutsideCreateResult> {
	if (action === 'new-todo') return createTodoOutside(plugin, params);
	if (action === 'new-task') return createTaskOutside(plugin, params);
	return { ok: false, message: 'Unknown action. Use new-todo or new-task.' };
}

export function registerOutsideCreate(plugin: MuseProjectsPlugin): void {
	plugin.registerObsidianProtocolHandler('muse-projects', (params) => {
		void runOutsideAction(plugin, requestedAction(params), params).then((result) => {
			new Notice(result.message);
		});
	});

	if (typeof plugin.registerCliHandler !== 'function') return;

	const flags = {
		title: { value: '<title>', description: 'Title', required: true },
		owner: { value: '<path>', description: 'Owner note path' },
		folder: { value: '<path>', description: 'Folder path' },
		project: { value: '<path-or-code>', description: 'Project note path or unique code' },
		scheduled: { value: '<date>', description: 'Scheduled date' },
		billable: { value: '<true|false>', description: 'Billable' },
		template: { value: '<stem>', description: 'Template stem' },
	};

	try {
		plugin.registerCliHandler(
			'muse-projects:new-todo',
			'Create a to-do through Muse Projects',
			flags,
			async (params) => resultText(await createTodoOutside(plugin, params)),
		);
		plugin.registerCliHandler(
			'muse-projects:new-task',
			'Create a task through Muse Projects',
			flags,
			async (params) => resultText(await createTaskOutside(plugin, params)),
		);
	} catch (err) {
		console.error('Muse Projects: CLI create registration failed', err);
	}
}
