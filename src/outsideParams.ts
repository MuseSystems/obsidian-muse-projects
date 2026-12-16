import {
	identifierCodeError,
	normalizeNoteFilename,
	normalizeProjectCode,
	suggestDocumentBasename,
	suggestFolderSlug,
	suggestOrganizationBasename,
	suggestProjectBasename,
} from './slug';

/** Query and CLI parameters. Absent keys are omitted. */
export type OutsideParams = Record<string, string | undefined>;

/**
 * Actions the URI and the CLI can run.
 * The order matches the create menus: organization, project, task, to-do, document, then the thin notes.
 */
export const OUTSIDE_CREATE_ACTIONS = [
	'new-organization',
	'new-project',
	'new-task',
	'new-todo',
	'new-document',
	'new-contact',
	'new-resource',
	'new-feature',
	'new-module',
	'new-requirement',
	'new-test-case',
	'new-question',
	'new-contract-term',
	'new-glossary-entry',
	'new-decision',
] as const;

export type OutsideCreateAction = (typeof OUTSIDE_CREATE_ACTIONS)[number];

export function isOutsideCreateAction(value: string): value is OutsideCreateAction {
	return (OUTSIDE_CREATE_ACTIONS as readonly string[]).includes(value);
}

export function unknownOutsideActionMessage(): string {
	return `Unknown action. Use ${OUTSIDE_CREATE_ACTIONS.join(', ')}.`;
}

/** `do` or `command` names the action. The protocol's own `action` is accepted only when it is one of these. */
export function outsideCreateAction(params: OutsideParams): string {
	const named = textParam(params, 'do')?.trim() || textParam(params, 'command')?.trim() || '';
	if (named) return named;
	const action = textParam(params, 'action')?.trim() ?? '';
	return isOutsideCreateAction(action) ? action : '';
}

export function textParam(params: OutsideParams, key: string): string | undefined {
	const value = params[key];
	return typeof value === 'string' ? value : undefined;
}

/** Vault folder path. `""` is the vault root. A leading slash is dropped. */
export function folderPathFromParam(raw: string): string {
	const trimmed = raw.trim().replace(/^\/+/, '');
	if (!trimmed || raw.trim() === '/') return '';
	return trimmed;
}

/** True when the text is a path rather than a code. */
export function looksLikePath(raw: string): boolean {
	return raw.includes('/') || raw.includes('\\') || raw.toLowerCase().endsWith('.md');
}

/**
 * `true`, `false`, `billable`, or `non-billable`.
 * An omitted value is null. The caller supplies the default.
 */
export function parseBillableFlag(
	raw: string | undefined,
): { ok: true; value: boolean | null } | { ok: false; message: string } {
	if (raw === undefined || !raw.trim()) return { ok: true, value: null };
	const text = raw.trim().toLowerCase();
	if (text === 'true' || text === 'billable') return { ok: true, value: true };
	if (text === 'false' || text === 'non-billable' || text === 'nonbillable') {
		return { ok: true, value: false };
	}
	return { ok: false, message: 'Billable must be true or false.' };
}

/** `true` or `false`. An omitted value is null. */
export function parseTrueFalse(
	raw: string | undefined,
	label: string,
): { ok: true; value: boolean | null } | { ok: false; message: string } {
	if (raw === undefined || !raw.trim()) return { ok: true, value: null };
	const text = raw.trim().toLowerCase();
	if (text === 'true') return { ok: true, value: true };
	if (text === 'false') return { ok: true, value: false };
	return { ok: false, message: `${label} must be true or false.` };
}

/**
 * Display name for a create.
 * `title` is the parameter. `name` is accepted for an organization or a project.
 * The two must match when both are set.
 */
export function outsideTitle(
	params: OutsideParams,
	requiredMessage: string,
): { ok: true; title: string } | { ok: false; message: string } {
	const title = textParam(params, 'title')?.trim() ?? '';
	const name = textParam(params, 'name')?.trim() ?? '';
	if (title && name && title !== name) {
		return { ok: false, message: 'Title and name must match.' };
	}
	const value = title || name;
	if (!value) return { ok: false, message: requiredMessage };
	return { ok: true, title: value };
}

/**
 * Code for an organization, a project, or a document.
 * `invalidPrefix` empty uses the identifier error alone, which is the document form.
 */
export function outsideCode(
	params: OutsideParams,
	emptyMessage: string,
	invalidPrefix: string,
): { ok: true; code: string } | { ok: false; message: string } {
	const code = normalizeProjectCode(textParam(params, 'code') ?? '');
	if (!code) return { ok: false, message: emptyMessage };
	const codeError = identifierCodeError(code);
	if (!codeError) return { ok: true, code };
	const message = invalidPrefix ? `${invalidPrefix}: ${codeError}` : codeError;
	return { ok: false, message };
}

export type OutsideContainerKind = 'organization' | 'project' | 'document';

/**
 * Folder name and note file name for a layout create.
 * An omitted folder name is the slug of the title. An omitted file name is the form's suggestion.
 */
export function outsideContainerNames(
	kind: OutsideContainerKind,
	title: string,
	code: string,
	folderName: string | undefined,
	filename: string | undefined,
): { ok: true; folderName: string; filename: string } | { ok: false; message: string } {
	const folder = containerFolderName(kind, title, folderName);
	if (!folder.ok) return folder;
	const file = containerFileName(kind, title, code, filename);
	if (!file.ok) return file;
	return { ok: true, folderName: folder.folderName, filename: file.filename };
}

function containerFolderName(
	kind: OutsideContainerKind,
	title: string,
	folderName: string | undefined,
): { ok: true; folderName: string } | { ok: false; message: string } {
	const required =
		kind === 'project'
			? 'Folder name is required.'
			: kind === 'document'
				? 'Document folder name is required.'
				: 'Organization folder name is required.';
	const separators =
		kind === 'project'
			? 'Project folder name must not contain path separators.'
			: kind === 'document'
				? 'Document folder name must not contain path separators.'
				: 'Organization folder name must not contain path separators.';
	const chosen = folderName === undefined ? suggestFolderSlug(title) : folderName.trim();
	if (!chosen) return { ok: false, message: required };
	if (chosen.includes('/') || chosen.includes('\\')) return { ok: false, message: separators };
	return { ok: true, folderName: chosen };
}

function containerFileName(
	kind: OutsideContainerKind,
	title: string,
	code: string,
	filename: string | undefined,
): { ok: true; filename: string } | { ok: false; message: string } {
	const required =
		kind === 'project'
			? 'Project note file name is required.'
			: kind === 'document'
				? 'Document note file name is required.'
				: 'Organization note file name is required.';
	const pathMessage =
		kind === 'project'
			? 'Project note file name must not contain a path.'
			: kind === 'document'
				? 'Document note file name must not contain a path.'
				: 'Organization note file name must not contain a path.';
	const raw =
		filename === undefined ? suggestedBasename(kind, code, title) : filename;
	if (filename === undefined && !raw) return { ok: false, message: required };
	const normalized = normalizeNoteFilename(raw);
	if (normalized) return { ok: true, filename: normalized };
	const text = raw.trim();
	return {
		ok: false,
		message: text.includes('/') || text.includes('\\') ? pathMessage : required,
	};
}

function suggestedBasename(kind: OutsideContainerKind, code: string, title: string): string {
	const base =
		kind === 'project'
			? suggestProjectBasename(code, title)
			: kind === 'document'
				? suggestDocumentBasename(code, title)
				: suggestOrganizationBasename(code, title);
	return base ? `${base}.md` : '';
}
