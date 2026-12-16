import { TFile, TFolder } from 'obsidian';
import {
	MSPRJ_ARCHETYPE_TASK,
	MSPRJ_CODE,
	MSPRJ_DOC_CODE,
	MSPRJ_ORG_CLOCK_FORMAT,
	MSPRJ_ORG_CODE,
	MSPRJ_ORG_DURATION_FORMAT,
	MSPRJ_ORG_SKEL_PROJECT,
	MSPRJ_ORG_TPL_TASK,
	MSPRJ_ORG_WEEK_START,
	MSPRJ_PRJ_CODE,
	TEMPLATE_SCAFFOLDS_DIR,
} from './constants';
import { createDocumentNote } from './createDocument';
import { createOrganizationNote } from './createOrganization';
import { createSubordinateNote, createThinNote } from './createSubordinate';
import { entityScopeFromFolder } from './entityScope';
import { folderByPath } from './folderSuggest';
import type MuseProjectsPlugin from './main';
import { documentFlowContextFromNote } from './newDocumentFlow';
import {
	orgResourceFlowContextFromFolder,
	orgResourceFlowContextFromNote,
} from './newOrgResourceFlow';
import {
	subordinateFlowContextFromFolder,
	subordinateFlowContextFromNote,
} from './newSubordinateFlow';
import { organizationTemplateStem, listNoteTemplateFiles, selectableTemplateStems, type TemplateSelection } from './noteTemplates';
import { chainFromFile, organizationCodeAbove } from './ownershipResolve';
import {
	folderPathFromParam,
	looksLikePath,
	outsideCode,
	outsideContainerNames,
	outsideTitle,
	parseBillableFlag,
	parseTrueFalse,
	textParam,
	type OutsideParams,
} from './outsideParams';
import {
	documentsWithCode,
	finishOutsideCreate,
	markdownFile,
	organizationsWithCode,
	outsideCaught,
	projectsWithCode,
	type OutsideCreateResult,
} from './outsideShared';
import { organizationFromFile, nearestOrganizationInFolder, type OrganizationNote } from './orgIndex';
import { ORG_RESOURCES, type OrgResourceKind } from './orgResources';
import { isUnderTemplatesPath } from './projectIndex';
import { nearestProjectInFolder, projectNoteFromFile } from './projectResolve';
import { scaffoldProject } from './scaffold';
import { discoverSkeletons, resolveSkeletonFolder, selectableSkeletonNames, type SkeletonSelection } from './skeletons';
import { suggestFolderSlug, normalizeOrganizationCode } from './slug';
import { SUBORDINATES, type SubordinateKind } from './subordinates';
import {
	normalizeTemplateStem,
	storedOrgChildTemplateStem,
	storedTaskTemplateStem,
	VAULT_DEFAULT_TEMPLATE_STEM,
} from './templateTokens';
import { parseClockFormat } from './clockFormat';
import { parseDurationFormat } from './durationFormat';
import { parseWeekStart } from './weekStart';

type Checked<T> = { ok: true } & T | { ok: false; message: string };

/**
 * Create an organization, project, document, contact, resource, or document subordinate.
 * Null when `action` is not one of those.
 */
export async function createOutsideArchetype(
	plugin: MuseProjectsPlugin,
	action: string,
	params: OutsideParams,
): Promise<OutsideCreateResult | null> {
	if (action === 'new-organization') return createOrganizationOutside(plugin, params);
	if (action === 'new-project') return createProjectOutside(plugin, params);
	if (action === 'new-document') return createDocumentOutside(plugin, params);
	const resource = ORG_RESOURCES.find((kind) => action === `new-${kind.id}`);
	if (resource) return createOrgResourceOutside(plugin, resource, params);
	const subordinate = SUBORDINATES.find((kind) => action === `new-${kind.id}`);
	if (subordinate) return createSubordinateOutside(plugin, subordinate, params);
	return null;
}

async function createOrganizationOutside(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	const title = outsideTitle(params, 'Organization name is required.');
	if (!title.ok) return title;
	const code = outsideCode(params, 'Organization code is required.', 'Organization code');
	if (!code.ok) return code;
	const names = outsideContainerNames(
		'organization',
		title.title,
		code.code,
		textParam(params, 'folderName'),
		textParam(params, 'filename'),
	);
	if (!names.ok) return names;
	const billable = parseBillableFlag(textParam(params, 'billable'));
	if (!billable.ok) return billable;
	if (billable.value === null) {
		return {
			ok: false,
			message: 'Organization billable is required — choose Billable or Non-billable.',
		};
	}
	const weekStart = readSetting(textParam(params, 'weekStart'), plugin.settings.weekStart, parseWeekStart, weekStartMessage);
	if (!weekStart.ok) return weekStart;
	const durationFormat = readSetting(
		textParam(params, 'durationFormat'),
		plugin.settings.durationFormat,
		parseDurationFormat,
		durationMessage,
	);
	if (!durationFormat.ok) return durationFormat;
	const clockFormat = readSetting(
		textParam(params, 'clockFormat'),
		plugin.settings.clockFormat,
		parseClockFormat,
		clockMessage,
	);
	if (!clockFormat.ok) return clockFormat;

	const ownerRaw = textParam(params, 'owner')?.trim() ?? '';
	let ownerFile: TFile | null = null;
	if (ownerRaw) {
		const resolved = resolveOrganizationFile(plugin, ownerRaw, templatesPath);
		if (!resolved.ok) return resolved;
		ownerFile = resolved.file;
	}
	const destination = explicitFolder(plugin, textParam(params, 'folder'));
	if (!destination.ok) return destination;
	const folder = destination.folder ?? ownerFile?.parent ?? null;
	if (!folder) return { ok: false, message: 'Folder is required.' };
	const parent = organizationParent(plugin, folder, ownerFile, templatesPath);
	if (!parent.ok) return parent;

	const layout = layoutSelection(textParam(params, 'skeleton'));
	if (!layout.ok) return layout;
	const projectChoices = skeletonChoiceNames(plugin, templatesPath, 'project');
	const projectStem = namedChoice(
		textParam(params, 'projectSkeleton'),
		projectChoices,
		'Skeleton name must be a layout folder name.',
		(stem) => `Skeleton "${TEMPLATE_SCAFFOLDS_DIR}/project/${stem}" was not found.`,
	);
	if (!projectStem.ok) return projectStem;
	const taskChoices = selectableTemplateStems(
		listNoteTemplateFiles(plugin.app, templatesPath, MSPRJ_ARCHETYPE_TASK),
	);
	const taskStem = namedChoice(
		textParam(params, 'taskTemplate'),
		taskChoices,
		'Template name must be a file stem.',
		(stem) => `Task template "${TEMPLATE_SCAFFOLDS_DIR}/task/${stem}.md" was not found.`,
	);
	if (!taskStem.ok) return taskStem;

	let skeleton: TFolder | null;
	try {
		skeleton = resolveSkeletonFolder(plugin.app, templatesPath, 'organization', layout.selection);
		const file = await createOrganizationNote(
			plugin.app,
			folder,
			names.folderName,
			{
				name: title.title,
				code: code.code,
				billable: billable.value,
				weekStart: weekStart.value,
				durationFormat: durationFormat.value,
				clockFormat: clockFormat.value,
				filename: names.filename,
				projectSkeletonStem: storedOrgChildTemplateStem(projectStem.stem),
				taskTemplateStem: storedOrgChildTemplateStem(taskStem.stem),
				owner: parent.parent?.file ?? null,
			},
			templatesPath,
			skeleton,
		);
		return finishOutsideCreate(
			plugin,
			file,
			`Created organization ${file.basename}`,
			MSPRJ_ORG_CODE,
		);
	} catch (err) {
		return outsideCaught('organization', err);
	}
}

async function createProjectOutside(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	if (!templatesPath) {
		return { ok: false, message: 'Set Templates path in Muse Projects settings.' };
	}
	const title = outsideTitle(params, 'Project name is required.');
	if (!title.ok) return title;
	const code = outsideCode(params, 'Project code is required.', 'Project code');
	if (!code.ok) return code;
	const names = outsideContainerNames(
		'project',
		title.title,
		code.code,
		textParam(params, 'folderName'),
		textParam(params, 'filename'),
	);
	if (!names.ok) return names;
	const billableFlag = parseBillableFlag(textParam(params, 'billable'));
	if (!billableFlag.ok) return billableFlag;
	const taskTodoFlag = parseTrueFalse(textParam(params, 'taskTodo'), 'taskTodo');
	if (!taskTodoFlag.ok) return taskTodoFlag;
	const located = locateProject(plugin, params, templatesPath);
	if (!located.ok) return located;

	const layout = projectLayoutSelection(
		plugin,
		templatesPath,
		located.organization.file,
		textParam(params, 'skeleton'),
	);
	if (!layout.ok) return layout;
	const taskStem = projectTaskStem(
		plugin,
		templatesPath,
		located.organization.file,
		textParam(params, 'taskTemplate'),
	);
	if (!taskStem.ok) return taskStem;
	let skeleton: TFolder | null;
	const billable =
		billableFlag.value !== null ? billableFlag.value : (located.organization.billable ?? false);
	const taskTodo = taskTodoFlag.value !== null ? taskTodoFlag.value : plugin.settings.taskTodoDefault;
	try {
		skeleton = resolveSkeletonFolder(plugin.app, templatesPath, 'project', layout.selection);
		const file = await scaffoldProject(
			plugin.app,
			located.destination,
			names.folderName,
			names.filename,
			{
				project_name: title.title,
				project_code: code.code,
				project_org: located.organization.code,
				owner_path: located.parentProject?.path ?? located.organization.file.path,
				billable,
				task_todo: taskTodo,
			},
			{
				projectTemplatesPath: templatesPath,
				skeleton,
				taskTemplateStem: taskStem.stem,
				child: located.parentProject !== null,
			},
		);
		return finishOutsideCreate(plugin, file, `Created project ${file.basename}`, MSPRJ_PRJ_CODE);
	} catch (err) {
		return outsideCaught('project', err);
	}
}

async function createDocumentOutside(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	const title = outsideTitle(params, 'Document title is required.');
	if (!title.ok) return title;
	if (!suggestFolderSlug(title.title)) {
		return { ok: false, message: 'Document title needs a letter or digit for the file name.' };
	}
	const code = outsideCode(params, 'Document code is required.', '');
	if (!code.ok) return code;
	const names = outsideContainerNames(
		'document',
		title.title,
		code.code,
		textParam(params, 'folderName'),
		textParam(params, 'filename'),
	);
	if (!names.ok) return names;
	const placed = documentPlace(plugin, params, templatesPath);
	if (!placed.ok) return placed;
	const layout = layoutSelection(textParam(params, 'skeleton'));
	if (!layout.ok) return layout;
	let skeleton: TFolder | null;
	try {
		skeleton = resolveSkeletonFolder(plugin.app, templatesPath, 'document', layout.selection);
		const file = await createDocumentNote(
			plugin.app,
			placed.destination,
			names.folderName,
			{
				title: title.title,
				code: code.code,
				filename: names.filename,
				owner: placed.owner,
			},
			templatesPath,
			skeleton,
		);
		return finishOutsideCreate(plugin, file, `Created document ${file.basename}`, MSPRJ_DOC_CODE);
	} catch (err) {
		return outsideCaught('document', err);
	}
}

async function createOrgResourceOutside(
	plugin: MuseProjectsPlugin,
	kind: OrgResourceKind,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	return createPlacedOutside(
		plugin,
		params,
		kind.label,
		`A ${kind.label.toLowerCase()} has to be created inside an organization or a project.`,
		(file) => orgResourceFlowContextFromNote(plugin.app, file, templatesPath),
		(folder) => orgResourceFlowContextFromFolder(plugin.app, folder, templatesPath),
		(raw) => resolveOrgOrProjectFile(plugin, raw, templatesPath),
		(fields) =>
			createThinNote(
				plugin.app,
				{
					archetype: kind.id,
					label: kind.label,
					title: fields.title,
					owner: fields.owner,
					folder: fields.folder,
					noteTemplate: fields.noteTemplate,
				},
				templatesPath,
			),
		null,
	);
}

async function createSubordinateOutside(
	plugin: MuseProjectsPlugin,
	kind: SubordinateKind,
	params: OutsideParams,
): Promise<OutsideCreateResult> {
	const templatesPath = plugin.settings.projectTemplatesPath.trim();
	return createPlacedOutside(
		plugin,
		params,
		kind.label,
		`A ${kind.label.toLowerCase()} has to be created inside a document.`,
		(file) => subordinateFlowContextFromNote(plugin.app, file, templatesPath),
		(folder) => subordinateFlowContextFromFolder(plugin.app, folder, templatesPath),
		(raw) => resolveDocumentFile(plugin, raw, templatesPath),
		(fields) =>
			createSubordinateNote(
				plugin.app,
				{
					archetype: kind.id,
					title: fields.title,
					owner: fields.owner,
					folder: fields.folder,
					noteTemplate: fields.noteTemplate,
				},
				templatesPath,
				plugin.settings.subordinateCodePrefixes,
			),
		MSPRJ_CODE,
	);
}

interface PlacedWrite {
	title: string;
	owner: TFile | null;
	folder: TFolder;
	noteTemplate: TemplateSelection;
}

async function createPlacedOutside(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
	label: string,
	scopeMessage: string,
	fromNote: (file: TFile) => { owner: TFile | null; folder: TFolder | null } | null,
	fromFolder: (folder: TFolder) => { owner: TFile | null; folder: TFolder | null } | null,
	resolveOwner: (raw: string) => Checked<{ file: TFile }>,
	write: (fields: PlacedWrite) => Promise<TFile>,
	codeKey: string | null,
): Promise<OutsideCreateResult> {
	const title = outsideTitle(params, `${label} title is required.`);
	if (!title.ok) return title;
	const ownerRaw = textParam(params, 'owner')?.trim() ?? '';
	const folderRaw = textParam(params, 'folder');
	let owner: TFile | null = null;
	let folderPath: string | null = null;
	if (ownerRaw) {
		const resolved = resolveOwner(ownerRaw);
		if (!resolved.ok) return resolved;
		const context = fromNote(resolved.file);
		if (!context) return { ok: false, message: scopeMessage };
		owner = context.owner;
		folderPath = context.folder ? (context.folder.path === '/' ? '' : context.folder.path) : null;
	}
	if (folderRaw !== undefined) {
		folderPath = folderPathFromParam(folderRaw);
		if (!ownerRaw) {
			const folder = folderByPath(plugin.app, folderPath);
			if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
			const context = fromFolder(folder);
			if (!context) return { ok: false, message: scopeMessage };
			owner = context.owner;
		}
	}
	if (folderPath === null) return { ok: false, message: 'Folder is required.' };
	const folder = folderByPath(plugin.app, folderPath);
	if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
	try {
		const file = await write({
			title: title.title,
			owner,
			folder,
			noteTemplate: noteTemplate(textParam(params, 'template')),
		});
		return finishOutsideCreate(
			plugin,
			file,
			`Created ${label.toLowerCase()} ${file.basename}`,
			codeKey,
		);
	} catch (err) {
		return outsideCaught(label.toLowerCase(), err);
	}
}

function noteTemplate(stem: string | undefined): TemplateSelection {
	const named = stem?.trim() ?? '';
	return named ? { kind: 'named', stem: named } : { kind: 'vault-default' };
}

/**
 * Destination and owner for a new document.
 * An owner note uses the same owner and folder as a create started from that note.
 * A folder alone uses the organization, project, or document that contains it.
 */
function documentPlace(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
	templatesPath: string,
): Checked<{ destination: TFolder; owner: TFile | null }> {
	const ownerRaw = textParam(params, 'owner')?.trim() ?? '';
	const folderRaw = textParam(params, 'folder');
	let owner: TFile | null = null;
	let destination: TFolder | null = null;
	if (ownerRaw) {
		const resolved = resolveDocumentOwnerFile(plugin, ownerRaw, templatesPath);
		if (!resolved.ok) return resolved;
		const context = documentFlowContextFromNote(plugin.app, resolved.file, templatesPath);
		owner = context.owner ?? null;
		destination = context.destination ?? null;
	}
	if (folderRaw !== undefined) {
		const folder = folderByPath(plugin.app, folderPathFromParam(folderRaw));
		if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
		destination = folder;
		if (!ownerRaw) owner = entityScopeFromFolder(plugin.app, folder, templatesPath)?.file ?? null;
	}
	if (!destination) return { ok: false, message: 'Folder is required.' };
	return { ok: true, destination, owner };
}

/**
 * Parent project, organization, and destination for a new project.
 * An explicit project owner wins. Otherwise a destination inside a project is owned by that project.
 * The organization is the one above that project, or the organization that was passed.
 */
function locateProject(
	plugin: MuseProjectsPlugin,
	params: OutsideParams,
	templatesPath: string,
): Checked<{ destination: TFolder; organization: OrganizationNote; parentProject: TFile | null }> {
	const ownerRaw = textParam(params, 'owner')?.trim() ?? '';
	const organizationRaw = textParam(params, 'organization')?.trim() ?? '';
	let parentProject: TFile | null = null;
	let explicitProject = false;
	let organization: OrganizationNote | null = null;
	if (ownerRaw) {
		const owner = resolveProjectOwner(plugin, ownerRaw, templatesPath);
		if (!owner.ok) return owner;
		if (owner.project) {
			parentProject = owner.project;
			explicitProject = true;
		} else if (owner.organization) {
			organization = owner.organization;
		}
	}
	if (organizationRaw) {
		const named = resolveOrganizationParam(plugin, organizationRaw, templatesPath);
		if (!named.ok) return named;
		if (organization && organization.code !== named.organization.code) {
			return { ok: false, message: 'Organization does not match the owner.' };
		}
		organization = named.organization;
	}
	const folder = explicitFolder(plugin, textParam(params, 'folder'));
	if (!folder.ok) return folder;
	let destination = folder.folder;
	if (!destination) destination = parentProject?.parent ?? organization?.file.parent ?? null;
	if (!destination) return { ok: false, message: 'Folder is required.' };
	if (!explicitProject) {
		const nearest = nearestProjectInFolder(plugin.app, destination, templatesPath);
		if (nearest) parentProject = nearest.file;
	}
	if (parentProject) {
		const derived = organizationAboveProject(plugin, parentProject, templatesPath);
		if (!derived.ok) return derived;
		if (organization && organization.code !== derived.organization.code) {
			return { ok: false, message: 'Organization does not match the parent project.' };
		}
		organization = derived.organization;
	}
	if (!organization) return { ok: false, message: 'Organization is required.' };
	return { ok: true, destination, organization, parentProject };
}

function organizationAboveProject(
	plugin: MuseProjectsPlugin,
	project: TFile,
	templatesPath: string,
): Checked<{ organization: OrganizationNote }> {
	const above = organizationCodeAbove(plugin.app, project);
	if (!above) {
		return { ok: false, message: "This project's owner chain cannot be recovered." };
	}
	const matches = organizationsWithCode(plugin, above, templatesPath);
	if (matches.length > 1) return { ok: false, message: 'Organization code is not unique.' };
	const organization = matches[0];
	if (!organization) {
		return {
			ok: false,
			message: `No organization note has ${MSPRJ_ORG_CODE} "${above}".`,
		};
	}
	return { ok: true, organization };
}

function resolveProjectOwner(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ project: TFile | null; organization: OrganizationNote | null }> {
	const file = markdownFile(plugin, raw);
	if (file) {
		const project = projectNoteFromFile(plugin.app, file, templatesPath);
		if (project) return { ok: true, project: project.file, organization: null };
		const organization = organizationFromFile(plugin.app, file, templatesPath);
		if (organization) return { ok: true, project: null, organization };
		return { ok: false, message: 'Owner must be an organization note or a project note.' };
	}
	if (looksLikePath(raw)) return { ok: false, message: `Owner note not found: ${raw}` };
	const projects = projectsWithCode(plugin, raw, templatesPath);
	const organizations = organizationsWithCode(plugin, raw, templatesPath);
	if (projects.length + organizations.length > 1) {
		return { ok: false, message: 'Owner code is not unique.' };
	}
	const project = projects[0];
	if (project) return { ok: true, project: project.file, organization: null };
	const organization = organizations[0];
	if (organization) return { ok: true, project: null, organization };
	return { ok: false, message: `Owner note not found: ${raw}` };
}

function resolveOrganizationParam(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ organization: OrganizationNote }> {
	const file = markdownFile(plugin, raw);
	if (file) {
		const organization = organizationFromFile(plugin.app, file, templatesPath);
		if (!organization) return { ok: false, message: 'New Project needs an organization note.' };
		return { ok: true, organization };
	}
	if (looksLikePath(raw)) return { ok: false, message: `Organization note not found: ${raw}` };
	return uniqueOrganization(plugin, raw, templatesPath, `Organization note not found: ${raw}`);
}

function resolveOrganizationFile(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ file: TFile }> {
	const file = markdownFile(plugin, raw);
	if (file) {
		const organization = organizationFromFile(plugin.app, file, templatesPath);
		if (!organization) return { ok: false, message: 'New Organization needs an organization note.' };
		return { ok: true, file: organization.file };
	}
	if (looksLikePath(raw)) return { ok: false, message: `Owner note not found: ${raw}` };
	const resolved = uniqueOrganization(plugin, raw, templatesPath, `Owner note not found: ${raw}`);
	if (!resolved.ok) return resolved;
	return { ok: true, file: resolved.organization.file };
}

function uniqueOrganization(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
	missing: string,
): Checked<{ organization: OrganizationNote }> {
	const matches = organizationsWithCode(plugin, raw, templatesPath);
	if (matches.length > 1) return { ok: false, message: 'Organization code is not unique.' };
	const organization = matches[0];
	if (!organization) {
		const code = normalizeOrganizationCode(raw);
		return {
			ok: false,
			message: code ? `No organization note has ${MSPRJ_ORG_CODE} "${code}".` : missing,
		};
	}
	return { ok: true, organization };
}

function resolveOrgOrProjectFile(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ file: TFile }> {
	const file = markdownFile(plugin, raw);
	if (file) return { ok: true, file };
	if (looksLikePath(raw)) return { ok: false, message: `Owner note not found: ${raw}` };
	const projects = projectsWithCode(plugin, raw, templatesPath);
	const organizations = organizationsWithCode(plugin, raw, templatesPath);
	if (projects.length + organizations.length > 1) {
		return { ok: false, message: 'Owner code is not unique.' };
	}
	const project = projects[0];
	if (project) return { ok: true, file: project.file };
	const organization = organizations[0];
	if (organization) return { ok: true, file: organization.file };
	return { ok: false, message: `Owner note not found: ${raw}` };
}

function resolveDocumentFile(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ file: TFile }> {
	const file = markdownFile(plugin, raw);
	if (file) return { ok: true, file };
	if (looksLikePath(raw)) return { ok: false, message: `Owner note not found: ${raw}` };
	const matches = documentsWithCode(plugin, raw, templatesPath);
	if (matches.length > 1) return { ok: false, message: 'Document code is not unique.' };
	const found = matches[0];
	if (!found) return { ok: false, message: `Owner note not found: ${raw}` };
	return { ok: true, file: found };
}

function resolveDocumentOwnerFile(
	plugin: MuseProjectsPlugin,
	raw: string,
	templatesPath: string,
): Checked<{ file: TFile }> {
	const file = markdownFile(plugin, raw);
	if (file) {
		if (isUnderTemplatesPath(file.path, templatesPath)) {
			return { ok: false, message: 'A document cannot be created inside the templates path.' };
		}
		return { ok: true, file };
	}
	if (looksLikePath(raw)) return { ok: false, message: `Owner note not found: ${raw}` };
	const docs = documentsWithCode(plugin, raw, templatesPath);
	const projects = projectsWithCode(plugin, raw, templatesPath);
	const organizations = organizationsWithCode(plugin, raw, templatesPath);
	const files = [
		...docs,
		...projects.map((project) => project.file),
		...organizations.map((organization) => organization.file),
	];
	if (files.length > 1) return { ok: false, message: 'Owner code is not unique.' };
	const found = files[0];
	if (!found) return { ok: false, message: `Owner note not found: ${raw}` };
	return { ok: true, file: found };
}

function organizationParent(
	plugin: MuseProjectsPlugin,
	destination: TFolder,
	ownerFile: TFile | null,
	templatesPath: string,
): Checked<{ parent: OrganizationNote | null }> {
	const parent = ownerFile
		? organizationFromFile(plugin.app, ownerFile, templatesPath)
		: nearestOrganizationInFolder(plugin.app, destination, templatesPath);
	if (ownerFile && !parent) {
		return { ok: false, message: 'New Organization needs an organization note.' };
	}
	if (!parent) return { ok: true, parent: null };
	const walked = chainFromFile(plugin.app, parent.file);
	if (!walked.ok) {
		return { ok: false, message: "This organization's owner chain cannot be recovered." };
	}
	return { ok: true, parent };
}

/** A passed folder. Null when the parameter was omitted. */
function explicitFolder(
	plugin: MuseProjectsPlugin,
	raw: string | undefined,
): Checked<{ folder: TFolder | null }> {
	if (raw === undefined) return { ok: true, folder: null };
	const folder = folderByPath(plugin.app, folderPathFromParam(raw));
	if (!folder) return { ok: false, message: 'Choose a folder in the vault.' };
	return { ok: true, folder };
}

function layoutSelection(raw: string | undefined): Checked<{ selection: SkeletonSelection }> {
	const requested = raw?.trim() ?? '';
	if (!requested) return { ok: true, selection: { kind: 'vault-default' } };
	const stem = normalizeTemplateStem(requested);
	if (!stem) return { ok: false, message: 'Skeleton name must be a layout folder name.' };
	if (stem === VAULT_DEFAULT_TEMPLATE_STEM) {
		return { ok: true, selection: { kind: 'vault-default' } };
	}
	return { ok: true, selection: { kind: 'named', stem } };
}

function projectLayoutSelection(
	plugin: MuseProjectsPlugin,
	templatesPath: string,
	orgFile: TFile,
	raw: string | undefined,
): Checked<{ selection: SkeletonSelection }> {
	const requested = raw?.trim() ?? '';
	if (requested) return layoutSelection(raw);
	const choices = skeletonChoiceNames(plugin, templatesPath, 'project');
	const inherited = organizationTemplateStem(plugin.app, orgFile, MSPRJ_ORG_SKEL_PROJECT);
	if (choices.length === 0) return { ok: true, selection: { kind: 'inherit', inheritedStem: inherited } };
	if (inherited && choices.includes(inherited)) {
		return { ok: true, selection: { kind: 'named', stem: inherited } };
	}
	return { ok: true, selection: { kind: 'vault-default' } };
}

function projectTaskStem(
	plugin: MuseProjectsPlugin,
	templatesPath: string,
	orgFile: TFile,
	raw: string | undefined,
): Checked<{ stem: string | null }> {
	const choices = selectableTemplateStems(
		listNoteTemplateFiles(plugin.app, templatesPath, MSPRJ_ARCHETYPE_TASK),
	);
	const inherited = organizationTemplateStem(plugin.app, orgFile, MSPRJ_ORG_TPL_TASK);
	const requested = raw?.trim() ?? '';
	if (!requested) {
		if (choices.length === 0) return { ok: true, stem: null };
		if (inherited && choices.includes(inherited)) {
			return { ok: true, stem: storedTaskTemplateStem(inherited, inherited) };
		}
		return { ok: true, stem: storedTaskTemplateStem(null, inherited) };
	}
	const chosen = namedChoice(
		raw,
		choices,
		'Template name must be a file stem.',
		(stem) => `Task template "${TEMPLATE_SCAFFOLDS_DIR}/task/${stem}.md" was not found.`,
	);
	if (!chosen.ok) return chosen;
	return { ok: true, stem: storedTaskTemplateStem(chosen.stem, inherited) };
}

function skeletonChoiceNames(
	plugin: MuseProjectsPlugin,
	templatesPath: string,
	owner: 'organization' | 'project' | 'document',
): string[] {
	return selectableSkeletonNames(
		discoverSkeletons(plugin.app, templatesPath, owner).map((folder) => folder.name),
	);
}

function namedChoice(
	raw: string | undefined,
	choices: readonly string[],
	emptyMessage: string,
	missing: (stem: string) => string,
): Checked<{ stem: string | null }> {
	const requested = raw?.trim() ?? '';
	if (!requested) return { ok: true, stem: null };
	const stem = normalizeTemplateStem(requested);
	if (!stem) return { ok: false, message: emptyMessage };
	if (stem === VAULT_DEFAULT_TEMPLATE_STEM) return { ok: true, stem: null };
	if (!choices.includes(stem)) return { ok: false, message: missing(stem) };
	return { ok: true, stem };
}

function readSetting<T extends string>(
	raw: string | undefined,
	fallback: T,
	parse: (value: unknown) => T | null,
	invalid: string,
): Checked<{ value: T }> {
	if (raw === undefined || !raw.trim()) return { ok: true, value: fallback };
	const parsed = parse(raw);
	if (!parsed) return { ok: false, message: invalid };
	return { ok: true, value: parsed };
}

const weekStartMessage = `${MSPRJ_ORG_WEEK_START} must be monday (Monday–Sunday), sunday (Sunday–Saturday), or saturday (Saturday–Friday).`;
const durationMessage = `${MSPRJ_ORG_DURATION_FORMAT} must be hours-minutes or decimal-hours.`;
const clockMessage = `${MSPRJ_ORG_CLOCK_FORMAT} must be 24-hour or 12-hour.`;
