import { normalizePath, TFile } from 'obsidian';
import { MSPRJ_DOC_CODE, MSPRJ_PRJ_CODE } from './constants';
import type MuseProjectsPlugin from './main';
import { listOrganizations, type OrganizationNote } from './orgIndex';
import { listProjectNotes } from './projectIndex';
import { listDocumentNotes } from './documentIndex';
import { projectNoteFromFile, type ResolvedProject } from './projectResolve';
import { normalizeOrganizationCode, normalizeProjectCode } from './slug';

export interface OutsideCreateResult {
	ok: boolean;
	message: string;
	path?: string;
	code?: string;
}

/** A markdown file at this path. A missing `.md` is tried once. */
export function markdownFile(plugin: MuseProjectsPlugin, raw: string): TFile | null {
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

/** Organization notes with this code. More than one is a vault the create rules did not allow. */
export function organizationsWithCode(
	plugin: MuseProjectsPlugin,
	code: string,
	templatesPath: string,
): OrganizationNote[] {
	const target = normalizeOrganizationCode(code);
	if (!target) return [];
	return listOrganizations(plugin.app, templatesPath).filter((org) => org.code === target);
}

/** Project notes with this code. */
export function projectsWithCode(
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

/** Document notes with this code. */
export function documentsWithCode(
	plugin: MuseProjectsPlugin,
	code: string,
	templatesPath: string,
): TFile[] {
	const target = normalizeProjectCode(code);
	if (!target) return [];
	const found: TFile[] = [];
	for (const file of listDocumentNotes(plugin.app, templatesPath)) {
		const existing = plugin.app.metadataCache.getFileCache(file)?.frontmatter?.[MSPRJ_DOC_CODE];
		if (typeof existing !== 'string') continue;
		if (normalizeProjectCode(existing) !== target) continue;
		found.push(file);
	}
	return found;
}

/** Frontmatter code, from the cache or the file text when the cache has not caught up. */
export async function readFrontmatterCode(
	plugin: MuseProjectsPlugin,
	file: TFile,
	key: string,
): Promise<string> {
	const cached = plugin.app.metadataCache.getFileCache(file)?.frontmatter?.[key];
	if (typeof cached === 'string' && cached.trim()) return cached.trim();
	const text = await plugin.app.vault.read(file);
	const match = new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(text);
	if (!match?.[1]) return '';
	return match[1].trim().replace(/^["']|["']$/g, '');
}

export function outsideCaught(scope: string, err: unknown): OutsideCreateResult {
	const message = err instanceof Error ? err.message : String(err);
	console.error(`Muse Projects: outside ${scope} create failed`, err);
	return { ok: false, message };
}

export function resultText(result: OutsideCreateResult): string {
	if (!result.ok) return result.message;
	const code = result.code ? ` ${result.code}` : '';
	return `${result.message}${code}${result.path ? ` ${result.path}` : ''}`;
}

/** Open the created note and attach its code for the CLI result. */
export async function finishOutsideCreate(
	plugin: MuseProjectsPlugin,
	file: TFile,
	message: string,
	codeKey: string | null,
): Promise<OutsideCreateResult> {
	await plugin.app.workspace.getLeaf(false).openFile(file);
	let code: string | undefined;
	if (codeKey) {
		const read = await readFrontmatterCode(plugin, file, codeKey);
		if (read) code = read;
	}
	return { ok: true, message, path: file.path, code };
}
