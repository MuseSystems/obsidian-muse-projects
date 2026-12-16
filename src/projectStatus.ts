import { Notice, TFile, type App } from 'obsidian';
import { MSPRJ_ARCHETYPE, MSPRJ_PRJ_STATUS, isProjectArchetype } from './constants';
import { isUnderTemplatesPath } from './projectIndex';

/**
 * Trimmed `msprj_prj_status` when `file` is a project note outside the templates tree.
 * Null when the file is not that note. Empty when the property is missing or not a string.
 */
export function projectMenuStatus(app: App, file: TFile, templatesPath: string): string | null {
	if (file.extension !== 'md') return null;
	if (isUnderTemplatesPath(file.path, templatesPath)) return null;
	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	if (!fm || !isProjectArchetype(fm[MSPRJ_ARCHETYPE])) return null;
	const raw = fm[MSPRJ_PRJ_STATUS];
	return typeof raw === 'string' ? raw.trim() : '';
}

/** Write `msprj_prj_status`. Does not stamp a completed date and does not cycle. */
export async function writeProjectStatus(app: App, file: TFile, status: string): Promise<void> {
	try {
		await app.fileManager.processFrontMatter(file, (fm) => {
			if (fm[MSPRJ_PRJ_STATUS] === status) return;
			fm[MSPRJ_PRJ_STATUS] = status;
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		new Notice(message);
		console.error('Muse Projects: project status write failed', err);
	}
}
