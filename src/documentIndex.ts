import { App, TFile } from 'obsidian';
import { MSPRJ_ARCHETYPE, MSPRJ_DOC_CODE, isDocumentArchetype } from './constants';
import { isUnderTemplatesPath } from './projectIndex';
import { normalizeProjectCode } from './slug';

/** Document notes outside the templates root. */
export function listDocumentNotes(app: App, templatesPath: string): TFile[] {
	const result: TFile[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		if (isUnderTemplatesPath(file.path, templatesPath)) continue;
		const fm = app.metadataCache.getFileCache(file)?.frontmatter;
		if (fm && isDocumentArchetype(fm[MSPRJ_ARCHETYPE])) result.push(file);
	}
	return result;
}

/**
 * An existing document note with this `msprj_doc_code`.
 * Comparison uses the project-code normalizer. Templates are excluded.
 */
export function findDocumentByCode(
	app: App,
	code: string,
	templatesPath: string,
): TFile | null {
	const target = normalizeProjectCode(code);
	if (!target) return null;
	for (const file of listDocumentNotes(app, templatesPath)) {
		const existing = app.metadataCache.getFileCache(file)?.frontmatter?.[MSPRJ_DOC_CODE];
		if (typeof existing !== 'string') continue;
		if (normalizeProjectCode(existing) === target) return file;
	}
	return null;
}
