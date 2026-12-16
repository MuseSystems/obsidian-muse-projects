import { Notice, TFile, type CliFlags } from 'obsidian';
import { MSPRJ_ARCHETYPE_TASK, MSPRJ_TDO_CODE, MSPRJ_TSK_CODE } from './constants';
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
import { createOutsideArchetype } from './outsideArchetypes';
import {
	folderPathFromParam,
	outsideCreateAction,
	parseBillableFlag,
	textParam,
	unknownOutsideActionMessage,
	type OutsideCreateAction,
	type OutsideParams,
} from './outsideParams';
import { isUnderTemplatesPath } from './projectIndex';
import { projectNoteFromFile, type ResolvedProject } from './projectResolve';
import { ORG_RESOURCES } from './orgResources';
import { SUBORDINATES } from './subordinates';
import {
	markdownFile,
	projectsWithCode,
	readFrontmatterCode,
	resultText,
	type OutsideCreateResult,
} from './outsideShared';

export type { OutsideCreateResult };

type ProjectLookup =
	| { ok: true; project: ResolvedProject }
	| { ok: false; message: string };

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
	const parsed = parseBillableFlag(raw);
	if (!parsed.ok) return parsed;
	if (parsed.value !== null) return { ok: true, value: parsed.value };
	if (project.billable === null) {
		return { ok: false, message: 'Billable is required — choose Billable or Non-billable.' };
	}
	return { ok: true, value: project.billable };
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
			plugin.settings.taskTodoStatuses,
		);
		await plugin.app.workspace.getLeaf(false).openFile(file);
		const code = await readFrontmatterCode(plugin, file, MSPRJ_TDO_CODE);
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
			plugin.settings.taskTodoStatuses,
		);
		await plugin.app.workspace.getLeaf(false).openFile(file);
		const code = await readFrontmatterCode(plugin, file, MSPRJ_TSK_CODE);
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

async function runOutsideAction(
	plugin: MuseProjectsPlugin,
	action: string,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	if (action === 'new-todo') return createTodoOutside(plugin, params);
	if (action === 'new-task') return createTaskOutside(plugin, params);
	const created = await createOutsideArchetype(plugin, action, params);
	if (created) return created;
	return { ok: false, message: unknownOutsideActionMessage() };
}

export function registerOutsideCreate(plugin: MuseProjectsPlugin): void {
	plugin.registerObsidianProtocolHandler('muse-projects', (params) => {
		void runOutsideAction(plugin, outsideCreateAction(params), params).then((result) => {
			new Notice(result.message);
		});
	});

	if (typeof plugin.registerCliHandler !== 'function') return;

	const taskFlags: CliFlags = {
		title: { value: '<title>', description: 'Title', required: true },
		owner: { value: '<path>', description: 'Owner note path' },
		folder: { value: '<path>', description: 'Folder path' },
		project: { value: '<path-or-code>', description: 'Project note path or unique code' },
		scheduled: { value: '<date>', description: 'Scheduled date' },
		billable: { value: '<true|false>', description: 'Billable' },
		template: { value: '<stem>', description: 'Template stem' },
	};
	registerCliCommand(plugin, 'new-todo', 'Create a to-do through Muse Projects', taskFlags, (params) =>
		createTodoOutside(plugin, params),
	);
	registerCliCommand(plugin, 'new-task', 'Create a task through Muse Projects', taskFlags, (params) =>
		createTaskOutside(plugin, params),
	);
	for (const command of archetypeCommands()) {
		registerCliCommand(plugin, command.action, command.description, command.flags, (params) =>
			createOutsideArchetype(plugin, command.action, params).then((result) => {
				if (result) return result;
				return { ok: false, message: unknownOutsideActionMessage() };
			}),
		);
	}
}

function registerCliCommand(
	plugin: MuseProjectsPlugin,
	action: OutsideCreateAction,
	description: string,
	flags: CliFlags,
	run: (params: OutsideParams) => Promise<OutsideCreateResult>,
): void {
	try {
		plugin.registerCliHandler(`muse-projects:${action}`, description, flags, async (params) =>
			resultText(await run(params)),
		);
	} catch (err) {
		console.error(`Muse Projects: CLI create registration failed for ${action}`, err);
	}
}

function archetypeCommands(): {
	action: OutsideCreateAction;
	description: string;
	flags: CliFlags;
}[] {
	const commands: { action: OutsideCreateAction; description: string; flags: CliFlags }[] = [
		{
			action: 'new-organization',
			description: 'Create an organization through Muse Projects',
			flags: organizationFlags(),
		},
		{
			action: 'new-project',
			description: 'Create a project through Muse Projects',
			flags: projectFlags(),
		},
		{
			action: 'new-document',
			description: 'Create a document through Muse Projects',
			flags: documentFlags(),
		},
	];
	for (const kind of ORG_RESOURCES) {
		commands.push({
			action: `new-${kind.id}`,
			description: `Create a ${kind.label.toLowerCase()} through Muse Projects`,
			flags: placedFlags('Owner note path, or a unique organization or project code'),
		});
	}
	for (const kind of SUBORDINATES) {
		commands.push({
			action: `new-${kind.id}`,
			description: `Create a ${kind.label.toLowerCase()} through Muse Projects`,
			flags: placedFlags('Owner note path, or a unique document code'),
		});
	}
	return commands;
}

function organizationFlags(): CliFlags {
	return {
		title: { value: '<name>', description: 'Organization name', required: true },
		name: { value: '<name>', description: 'Alias of title' },
		code: { value: '<code>', description: 'Unique organization code', required: true },
		billable: { value: '<true|false>', description: 'Billable', required: true },
		folder: {
			value: '<path>',
			description: "Destination folder. Defaults to the parent organization's folder",
		},
		owner: { value: '<path-or-code>', description: 'Parent organization note path or unique code' },
		folderName: { value: '<name>', description: 'New folder name. Defaults to a slug of the title' },
		filename: { value: '<file>', description: "Note file name. Defaults to the form's suggestion" },
		skeleton: { value: '<folder>', description: 'Organization layout. Defaults to the vault default' },
		projectSkeleton: { value: '<folder>', description: 'Project layout stored for child projects' },
		taskTemplate: { value: '<stem>', description: 'Task template stored for child projects' },
		weekStart: { value: '<monday|sunday|saturday>', description: 'Week start. Defaults to the plugin standard' },
		durationFormat: {
			value: '<hours-minutes|decimal-hours>',
			description: 'Duration format. Defaults to the plugin standard',
		},
		clockFormat: {
			value: '<24-hour|12-hour>',
			description: 'Clock format. Defaults to the plugin standard',
		},
	};
}

function projectFlags(): CliFlags {
	return {
		title: { value: '<name>', description: 'Project name', required: true },
		name: { value: '<name>', description: 'Alias of title' },
		code: { value: '<code>', description: 'Unique project code', required: true },
		organization: { value: '<path-or-code>', description: 'Organization note path or unique code' },
		owner: {
			value: '<path-or-code>',
			description: 'Organization or project note path, or a unique code',
		},
		folder: { value: '<path>', description: "Destination folder. Defaults to the owner note's folder" },
		folderName: { value: '<name>', description: 'New folder name. Defaults to a slug of the title' },
		filename: { value: '<file>', description: "Note file name. Defaults to the form's suggestion" },
		billable: { value: '<true|false>', description: "Billable. Defaults to the organization's value" },
		taskTodo: { value: '<true|false>', description: 'New tasks are to-dos. Defaults to the plugin setting' },
		skeleton: { value: '<folder>', description: 'Project layout. Defaults as the form does' },
		taskTemplate: { value: '<stem>', description: 'Task template stem. Defaults as the form does' },
	};
}

function documentFlags(): CliFlags {
	return {
		title: { value: '<title>', description: 'Document title', required: true },
		code: { value: '<code>', description: 'Unique document code', required: true },
		folder: { value: '<path>', description: 'Destination folder' },
		owner: {
			value: '<path-or-code>',
			description: 'Owner note path, or a unique organization, project, or document code',
		},
		folderName: { value: '<name>', description: 'New folder name. Defaults to a slug of the title' },
		filename: { value: '<file>', description: "Note file name. Defaults to the form's suggestion" },
		skeleton: { value: '<folder>', description: 'Document layout. Defaults to the vault default' },
	};
}

function placedFlags(ownerDescription: string): CliFlags {
	return {
		title: { value: '<title>', description: 'Title', required: true },
		owner: { value: '<path-or-code>', description: ownerDescription },
		folder: { value: '<path>', description: 'Folder path' },
		template: { value: '<stem>', description: 'Template stem' },
	};
}
