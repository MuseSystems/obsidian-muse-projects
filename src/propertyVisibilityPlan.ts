import {
	MSPRJ_ARCHETYPE,
	MSPRJ_DOC_LAYOUT,
	MSPRJ_DOC_SEQ,
	MSPRJ_DOC_TODO_DIR,
	MSPRJ_ID,
	MSPRJ_ORG_SKEL_PROJECT,
	MSPRJ_ORG_TODO_DIR,
	MSPRJ_ORG_TPL_TASK,
	MSPRJ_PRJ_NEXT_TASK_ID,
	MSPRJ_PRJ_PARENT,
	MSPRJ_PRJ_TODO_DIR,
	MSPRJ_PRJ_TPL_TASK,
	MSPRJ_REPORT_ORG,
	MSPRJ_TSK_TIME_ENTRIES,
	isManagedArchetype,
} from './constants';

/** Class on a markdown view while its mechanical properties are hidden. */
export const HIDE_MECHANICAL_CLASS = 'msprj-hide-mechanical';

/**
 * Machinery hidden by the setting and by the open-note flip.
 * Names, titles, codes, owner, status, dates, and the other fields a person reads stay visible.
 */
export const MECHANICAL_PROPERTY_KEYS: readonly string[] = [
	MSPRJ_ARCHETYPE,
	MSPRJ_ID,
	MSPRJ_ORG_TODO_DIR,
	MSPRJ_PRJ_TODO_DIR,
	MSPRJ_DOC_TODO_DIR,
	MSPRJ_DOC_LAYOUT,
	MSPRJ_ORG_SKEL_PROJECT,
	MSPRJ_ORG_TPL_TASK,
	MSPRJ_PRJ_TPL_TASK,
	MSPRJ_PRJ_NEXT_TASK_ID,
	MSPRJ_DOC_SEQ,
	MSPRJ_TSK_TIME_ENTRIES,
	MSPRJ_REPORT_ORG,
	MSPRJ_PRJ_PARENT,
];

/** A flip for one open view. It matches only while that view still shows `path`. */
export interface PropertyVisibilityOverride {
	path: string;
	hidden: boolean;
}

/** True only for boolean true. Missing, false, and any other stored value leave the properties visible. */
export function hideMechanicalPropertiesEnabled(value: unknown): boolean {
	return value === true;
}

/**
 * Whether the properties block hides machinery.
 * A matching override wins. Any other override is ignored, and the setting is used.
 */
export function mechanicalPropertiesHidden(
	settingHidden: boolean,
	override: PropertyVisibilityOverride | null,
	openPath: string | null,
): boolean {
	if (override && openPath !== null && override.path === openPath) {
		return override.hidden;
	}
	return settingHidden;
}

/**
 * A Muse note outside the templates path.
 * Template files keep every property visible so the machinery can be edited.
 */
export function pluginArtifactNote(note: { archetype: unknown; underTemplates: boolean }): boolean {
	if (note.underTemplates) {
		return false;
	}
	return isManagedArchetype(note.archetype);
}

/** CSS for the properties block. Source mode has no property rows, so the YAML stays. */
export function mechanicalPropertyCss(): string {
	const rows = MECHANICAL_PROPERTY_KEYS.map(
		(key) => `.${HIDE_MECHANICAL_CLASS} .metadata-property[data-property-key="${key}"]`,
	).join(',\n');
	const keys = MECHANICAL_PROPERTY_KEYS.map((key) => `[data-property-key="${key}"]`).join(', ');
	return [
		`${rows} {`,
		'\tdisplay: none !important;',
		'}',
		`.${HIDE_MECHANICAL_CLASS} .metadata-properties:not(:has(.metadata-property:not(${keys}))) {`,
		'\tdisplay: none !important;',
		'}',
		'',
	].join('\n');
}
