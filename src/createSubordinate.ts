import { App, getFrontMatterInfo, normalizePath, parseYaml, TFile, TFolder } from 'obsidian';
import {
	MSPRJ_ARCHETYPE,
	MSPRJ_CODE,
	MSPRJ_DOC_CODE,
	MSPRJ_DOC_SEQ,
	MSPRJ_ID,
	MSPRJ_OWNER,
	MSPRJ_TITLE,
	type SubordinateArchetypeId,
	type ThinNoteArchetypeId,
} from './constants';
import { entityScopeFromFile, entityScopeFromFolder } from './entityScope';
import { ensureNoteHeadingTitle } from './noteTitle';
import {
	NoteTemplateError,
	assertTemplateFrontmatter,
	readCoreTemplateFormats,
	readNoteTemplate,
	renderNoteTemplate,
	type TemplateSelection,
} from './noteTemplates';
import { isUnderTemplatesPath } from './projectIndex';
import { ensureMsprjPropertyTypes } from './propertyTypes';
import {
	identifierCodeError,
	normalizeProjectCode,
	suggestCodedNoteBasename,
	suggestFolderSlug,
	suggestSubordinateBasename,
} from './slug';
import {
	assignSubordinateSequence,
	formatSubordinateCode,
	type SubordinateCodePrefixes,
} from './subordinateCodes';
import { subordinateKind } from './subordinates';
import { newObjectId } from './uuid';

export class CreateSubordinateError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'CreateSubordinateError';
	}
}

export interface CreateSubordinateFields {
	archetype: SubordinateArchetypeId;
	title: string;
	/** Null leaves the note with no owner. The starting note is the usual owner. */
	owner: TFile | null;
	folder: TFolder;
	noteTemplate: TemplateSelection;
}

export interface CreateThinNoteFields {
	archetype: ThinNoteArchetypeId;
	label: string;
	title: string;
	/** Null leaves the note with no owner. The starting note is the usual owner. */
	owner: TFile | null;
	folder: TFolder;
	noteTemplate: TemplateSelection;
	/** Set on a subordinate note. Absent on a contact or a resource. */
	code?: string;
}

/**
 * Create one subordinate document note.
 * The code comes from the innermost document: its code, the type prefix, and the next sequence.
 */
export async function createSubordinateNote(
	app: App,
	fields: CreateSubordinateFields,
	templatesPath: string,
	prefixes: SubordinateCodePrefixes,
): Promise<TFile> {
	const kind = subordinateKind(fields.archetype);
	const title = fields.title.trim();
	if (!title) {
		throw new CreateSubordinateError(`${kind.label} title is required.`);
	}
	if (!suggestFolderSlug(title)) {
		throw new CreateSubordinateError(
			`${kind.label} title needs a letter or digit for the file name.`,
		);
	}
	const code = await allocateSubordinateCode(app, fields, templatesPath, prefixes, kind.label);
	return createThinNote(
		app,
		{
			archetype: kind.id,
			label: kind.label,
			title: fields.title,
			owner: fields.owner,
			folder: fields.folder,
			noteTemplate: fields.noteTemplate,
			code,
		},
		templatesPath,
	);
}

async function allocateSubordinateCode(
	app: App,
	fields: CreateSubordinateFields,
	templatesPath: string,
	prefixes: SubordinateCodePrefixes,
	label: string,
): Promise<string> {
	const document = containingDocument(app, fields.folder, fields.owner, templatesPath);
	if (!document) {
		throw new CreateSubordinateError(`A ${label.toLowerCase()} has to be created inside a document.`);
	}
	const prefix = prefixes[fields.archetype];
	if (!prefix || identifierCodeError(prefix)) {
		throw new CreateSubordinateError(`Set a code prefix for ${label} in settings.`);
	}
	let docCode = '';
	try {
		docCode = documentCode(await readFrontMatter(app, document));
	} catch (err) {
		throw new CreateSubordinateError(
			err instanceof Error ? err.message : `Could not read ${document.path}.`,
		);
	}
	if (!docCode) {
		throw new CreateSubordinateError(
			`Set ${MSPRJ_DOC_CODE} on ${document.path} before creating a ${label.toLowerCase()}.`,
		);
	}
	if (identifierCodeError(docCode)) {
		throw new CreateSubordinateError(
			`${MSPRJ_DOC_CODE} on ${document.path} must use letters, digits, hyphens, or underscores, starting with a letter or digit.`,
		);
	}

	let assigned = 0;
	let failure = '';
	await app.fileManager.processFrontMatter(document, (fm) => {
		const current = documentCode(fm);
		if (!current || identifierCodeError(current)) {
			failure = `Set ${MSPRJ_DOC_CODE} on ${document.path} before creating a ${label.toLowerCase()}.`;
			return;
		}
		docCode = current;
		const next = assignSubordinateSequence(fm[MSPRJ_DOC_SEQ], fields.archetype);
		assigned = next.assigned;
		fm[MSPRJ_DOC_SEQ] = next.list;
	});
	if (failure || !assigned) {
		throw new CreateSubordinateError(
			failure || `Could not take the next ${label.toLowerCase()} number on ${document.path}.`,
		);
	}
	return formatSubordinateCode(docCode, prefix, assigned);
}

function containingDocument(
	app: App,
	folder: TFolder,
	owner: TFile | null,
	templatesPath: string,
): TFile | null {
	const fromFolder = entityScopeFromFolder(app, folder, templatesPath);
	if (fromFolder?.kind === 'document') return fromFolder.file;
	if (!owner) return null;
	const fromOwner = entityScopeFromFile(app, owner, templatesPath);
	return fromOwner?.kind === 'document' ? fromOwner.file : null;
}

function documentCode(fm: Record<string, unknown> | null): string {
	const raw = fm?.[MSPRJ_DOC_CODE];
	return typeof raw === 'string' ? normalizeProjectCode(raw) : '';
}

async function readFrontMatter(app: App, file: TFile): Promise<Record<string, unknown>> {
	const raw = await app.vault.read(file);
	const info = getFrontMatterInfo(raw);
	if (!info.exists) return {};
	const parsed = parseYaml(info.frontmatter);
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
	return parsed as Record<string, unknown>;
}

/** Create one contact, resource, or subordinate document note. The archetype has no behavior of its own. */
export async function createThinNote(
	app: App,
	fields: CreateThinNoteFields,
	templatesPath: string,
): Promise<TFile> {
	const kind = { id: fields.archetype, label: fields.label };
	const title = fields.title.trim();
	if (!title) {
		throw new CreateSubordinateError(`${kind.label} title is required.`);
	}
	const code = fields.code?.trim() ?? '';
	const basename = code ? suggestCodedNoteBasename(code, title) : suggestSubordinateBasename(kind.id, title);
	if (!basename) {
		throw new CreateSubordinateError(
			`${kind.label} title needs a letter or digit for the file name.`,
		);
	}
	if (isUnderTemplatesPath(fields.folder.path, templatesPath)) {
		throw new CreateSubordinateError(
			`A ${kind.label.toLowerCase()} cannot be created inside the templates path.`,
		);
	}

	let raw: string;
	try {
		raw = await readNoteTemplate(app, templatesPath, kind.id, fields.noteTemplate);
	} catch (err) {
		if (err instanceof NoteTemplateError) throw new CreateSubordinateError(err.message);
		throw err;
	}

	const folderPath = fields.folder.path === '/' ? '' : fields.folder.path;
	const path = normalizePath(folderPath ? `${folderPath}/${basename}.md` : `${basename}.md`);
	if (app.vault.getAbstractFileByPath(path)) {
		throw new CreateSubordinateError(`${kind.label} file already exists: ${path}`);
	}

	const id = newObjectId();
	const ownerLink = fields.owner ? `[[${fields.owner.path}]]` : '';
	const formats = readCoreTemplateFormats(app);
	let rendered: string;
	try {
		rendered = renderNoteTemplate(raw, {
			title: basename,
			now: new Date(),
			dateFormat: formats.dateFormat,
			timeFormat: formats.timeFormat,
			fields: {
				[MSPRJ_ARCHETYPE]: kind.id,
				[MSPRJ_ID]: id,
				[MSPRJ_TITLE]: title,
				[MSPRJ_OWNER]: ownerLink,
				...(code ? { [MSPRJ_CODE]: code } : {}),
			},
		});
		assertTemplateFrontmatter(rendered);
	} catch (err) {
		if (err instanceof NoteTemplateError) throw new CreateSubordinateError(err.message);
		throw err;
	}

	const file = await app.vault.create(path, rendered);
	await app.fileManager.processFrontMatter(file, (fm) => {
		fm[MSPRJ_ARCHETYPE] = kind.id;
		fm[MSPRJ_ID] = id;
		fm[MSPRJ_TITLE] = title;
		fm[MSPRJ_OWNER] = ownerLink || null;
		if (code) fm[MSPRJ_CODE] = code;
	});
	await ensureNoteHeadingTitle(app, file, code ? `${code} - ${title}` : title);
	await ensureMsprjPropertyTypes(app);
	return file;
}
