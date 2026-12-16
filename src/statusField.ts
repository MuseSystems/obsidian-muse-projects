import { Notice, TFile, type App } from 'obsidian';
import {
	MSPRJ_ARCHETYPE,
	MSPRJ_DOC_STATUS,
	MSPRJ_ORG_STATUS,
	isDocumentArchetype,
	isOrganizationArchetype,
} from './constants';
import { isUnderTemplatesPath } from './projectIndex';
import { assignStatusField, menuStatusText } from './statusFieldPlan';

/**
 * Trimmed status when `file` is an organization note outside the templates tree.
 * Null when the file is not that note. Empty when the property is missing or not a string.
 */
export function organizationMenuStatus(app: App, file: TFile, templatesPath: string): string | null {
	return readMenuStatus(app, file, templatesPath, isOrganizationArchetype, MSPRJ_ORG_STATUS);
}

/**
 * Trimmed status when `file` is a document root outside the templates tree.
 * Null for every other note, including a subordinate. Empty when the property is missing or not a string.
 */
export function documentMenuStatus(app: App, file: TFile, templatesPath: string): string | null {
	return readMenuStatus(app, file, templatesPath, isDocumentArchetype, MSPRJ_DOC_STATUS);
}

/** Write `msprj_org_status`. Does not stamp a completed date and does not cycle. */
export async function writeOrganizationStatus(app: App, file: TFile, status: string): Promise<void> {
	await writeStatus(app, file, MSPRJ_ORG_STATUS, status, 'organization status write failed');
}

/** Write `msprj_doc_status`. Does not stamp a completed date and does not cycle. */
export async function writeDocumentStatus(app: App, file: TFile, status: string): Promise<void> {
	await writeStatus(app, file, MSPRJ_DOC_STATUS, status, 'document status write failed');
}

function readMenuStatus(
	app: App,
	file: TFile,
	templatesPath: string,
	matches: (value: unknown) => boolean,
	property: string,
): string | null {
	const fm = app.metadataCache.getFileCache(file)?.frontmatter;
	return menuStatusText({
		extension: file.extension,
		underTemplates: isUnderTemplatesPath(file.path, templatesPath),
		archetype: fm?.[MSPRJ_ARCHETYPE],
		matches,
		raw: fm?.[property],
	});
}

async function writeStatus(
	app: App,
	file: TFile,
	property: string,
	status: string,
	failure: string,
): Promise<void> {
	try {
		await app.fileManager.processFrontMatter(file, (fm) => {
			assignStatusField(fm, property, status);
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		new Notice(message);
		console.error(`Muse Projects: ${failure}`, err);
	}
}
