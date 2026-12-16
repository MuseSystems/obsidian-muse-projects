import { App, Notice, PluginSettingTab, Setting } from 'obsidian';
import type MuseProjectsPlugin from './main';
import { FolderPathSuggest } from './folderSuggest';
import {
	CLOCK_FORMAT_LABELS,
	CLOCK_FORMATS,
	DEFAULT_CLOCK_FORMAT,
	parseClockFormat,
	type ClockFormat,
} from './clockFormat';
import {
	DEFAULT_DURATION_FORMAT,
	DURATION_FORMATS,
	DURATION_FORMAT_LABELS,
	parseDurationFormat,
	type DurationFormat,
} from './durationFormat';
import {
	DEFAULT_WEEK_START,
	WEEK_STARTS,
	WEEK_START_LABELS,
	parseWeekStart,
	type WeekStart,
} from './weekStart';
import { normalizeLegacyTemplateNoticeRoots } from './legacyTemplateNotice';
import { applyInstalledStatusBases } from './applyStatusBases';
import { installBundledTemplates, replaceUnmodifiedTemplates } from './seedTemplates';
import {
	normalizeStoredTemplateSeed,
	templatesPathCharacterNotice,
	type TemplateSeedRecord,
} from './templateSeedPlan';
import { hideMechanicalPropertiesEnabled } from './propertyVisibilityPlan';
import {
	normalizeAppliedProjectActiveStatuses,
	normalizeStatusSettings,
	statusListError,
	type StatusListId,
	type StatusValue,
} from './statusLists';
import { renderStatusListSettings } from './statusSettings';
import { refreshTaskControls } from './taskControl';
import { refreshTaskEditors } from './taskSurface';
import { taskTodoEnabled } from './taskTodo';
import { SUBORDINATES } from './subordinates';
import {
	normalizeSubordinateCodePrefixes,
	type SubordinateCodePrefixes,
} from './subordinateCodes';
import { identifierCodeError, normalizeProjectCode } from './slug';
import {
	DEFAULT_WORK_LOG_DATE_FORMAT,
	DEFAULT_WORK_LOG_HEADING_LEVEL,
	DEFAULT_WORK_LOG_LABEL,
	parseWorkLogDateFormat,
	parseWorkLogHeadingLevel,
	parseWorkLogLabel,
} from './workLog';

export interface MuseProjectsSettings {
	/**
	 * Vault-relative template root.
	 * The stored key stays `projectTemplatesPath` so existing vault data still loads.
	 * `scaffolds/organization/<layout>/`, `scaffolds/project/<layout>/`, and
	 * `scaffolds/document/<layout>/` are layouts.
	 * The folder `default` is the vault default layout. Its `_org.md`, `_prj.md`, or `_doc.md` is the note template.
	 * `scaffolds/task/` and `scaffolds/todo/` hold note templates.
	 * `bases/` and `daily/` are installed in this folder.
	 * The path cannot contain `[`, `]`, `#`, `^`, `|`, `"`, `'`, or `\`.
	 */
	projectTemplatesPath: string;
	/**
	 * Week used by reports that span organizations.
	 * `monday` is Monday–Sunday. `sunday` is Sunday–Saturday. `saturday` is Saturday–Friday.
	 * A report for one organization uses that note's `msprj_org_week_start`.
	 */
	weekStart: WeekStart;
	/**
	 * How reports that span organizations print a duration.
	 * `hours-minutes` is `1:30`. `decimal-hours` is hundredths of an hour (`1.50`).
	 * A report for one organization uses that note's `msprj_org_duration_format`.
	 */
	durationFormat: DurationFormat;
	/**
	 * How reports that span organizations print a civil clock time.
	 * `24-hour` is `14:30:05`. `12-hour` is `2:30:05 PM`.
	 * A report for one organization uses that note's `msprj_org_clock_format`.
	 * Durations use `durationFormat`.
	 */
	clockFormat: ClockFormat;
	/**
	 * Next global to-do number. Create rereads the stored value, takes it, then advances it by one.
	 * File names pad it to five digits (`todo-00042`).
	 * A stored value that is not an integer of 1 or greater is ignored and the in-memory number stands.
	 */
	nextTodoId: number;
	/**
	 * Copied onto each new project as `msprj_prj_task_todo`.
	 * While that checkbox is on, a new task on the project is also a to-do.
	 * Off is the default.
	 */
	taskTodoDefault: boolean;
	/**
	 * Task and to-do statuses, in menu order.
	 * The value is stored on the note and shown in the menu.
	 * Cycle values are the mark-click order.
	 * Unset loads the starting list.
	 */
	taskTodoStatuses: StatusValue[];
	/**
	 * Project statuses, in list order.
	 * The file menu and the editor menu on a project note write this list.
	 * There is no project mark and no click cycle.
	 * Unset loads the starting list.
	 */
	projectStatuses: StatusValue[];
	/**
	 * Active project values written by Apply to installed bases.
	 * The active-projects report matches these, ignoring case.
	 * Null means that apply has not stored a list, and the report still matches `active`.
	 */
	appliedProjectActiveStatuses: string[] | null;
	/**
	 * Organization statuses, in list order.
	 * The file menu and the editor menu on an organization note write `msprj_org_status`.
	 * There is no mark and no click cycle.
	 * Unset loads the starting list.
	 */
	organizationStatuses: StatusValue[];
	/**
	 * Document statuses, in list order.
	 * The file menu and the editor menu on a document root write `msprj_doc_status`.
	 * Subordinates are not included. There is no mark and no click cycle.
	 * Unset loads the starting list.
	 */
	documentStatuses: StatusValue[];
	/**
	 * Code prefix for each subordinate type. Unique across types.
	 * A new subordinate code is `<document code>-<prefix>-<sequence>`.
	 * Changing a prefix affects notes created after the change.
	 */
	subordinateCodePrefixes: SubordinateCodePrefixes;
	/** ATX level of Insert work log heading. 1 through 6. 4 when unset. */
	workLogHeadingLevel: number;
	/** Label before the stamp. Blank leaves the stamp alone. */
	workLogLabel: string;
	/** Moment format for the work log stamp. `YYYY-MM-DD HH:mm` when unset. */
	workLogDateFormat: string;
	/**
	 * When true, a plugin update replaces a seeded template file that still matches
	 * the copy this plugin last wrote. Off leaves those files as they are.
	 */
	updateInstalledTemplates: boolean;
	/** The operator skipped the first-run folder prompt. Settings can install later. */
	templateInstallDeclined: boolean;
	/**
	 * When true, opening a Muse note hides mechanical properties in the properties block.
	 * Names, codes, owner, status, and dates stay. Off when unset.
	 * A right-click on the open note flips that view until the view leaves the file.
	 */
	hideMechanicalProperties: boolean;
	/**
	 * Templates roots for which the old top-level archetype folders were named
	 * as no longer read. One entry per root. A new root can be named once.
	 */
	legacyTemplateNoticeRoots: string[];
	/**
	 * Seed records keyed by templates root, then by path relative to that root.
	 * `seeded` is a file this plugin wrote, or one that already matched the shipped copy.
	 * `preexisting` was already in the folder and differed from the shipped copy.
	 * A removed file stays removed until install writes it again.
	 */
	templateSeeds: Record<string, Record<string, TemplateSeedRecord>>;
}

export const DEFAULT_SETTINGS: MuseProjectsSettings = {
	projectTemplatesPath: '',
	weekStart: DEFAULT_WEEK_START,
	durationFormat: DEFAULT_DURATION_FORMAT,
	clockFormat: DEFAULT_CLOCK_FORMAT,
	nextTodoId: 1,
	taskTodoDefault: false,
	...normalizeStatusSettings(undefined),
	appliedProjectActiveStatuses: null,
	subordinateCodePrefixes: normalizeSubordinateCodePrefixes(undefined),
	workLogHeadingLevel: DEFAULT_WORK_LOG_HEADING_LEVEL,
	workLogLabel: DEFAULT_WORK_LOG_LABEL,
	workLogDateFormat: DEFAULT_WORK_LOG_DATE_FORMAT,
	updateInstalledTemplates: false,
	templateInstallDeclined: false,
	hideMechanicalProperties: false,
	legacyTemplateNoticeRoots: [],
	templateSeeds: {},
};

/** Fill missing or unrecognized stored settings. Does not rewrite the vault file. */
export function normalizeSettings(stored: unknown): MuseProjectsSettings {
	const record =
		stored !== null && typeof stored === 'object'
			? (stored as Record<string, unknown>)
			: {};
	const path = record.projectTemplatesPath;
	const seed = normalizeStoredTemplateSeed(stored);
	const statuses = normalizeStatusSettings(stored);
	return {
		projectTemplatesPath: typeof path === 'string' ? path : DEFAULT_SETTINGS.projectTemplatesPath,
		weekStart: parseWeekStart(record.weekStart) ?? DEFAULT_SETTINGS.weekStart,
		durationFormat:
			parseDurationFormat(record.durationFormat) ?? DEFAULT_SETTINGS.durationFormat,
		clockFormat: parseClockFormat(record.clockFormat) ?? DEFAULT_SETTINGS.clockFormat,
		nextTodoId: parseNextTodoId(record.nextTodoId),
		taskTodoDefault: taskTodoEnabled(record.taskTodoDefault),
		taskTodoStatuses: statuses.taskTodoStatuses,
		projectStatuses: statuses.projectStatuses,
		appliedProjectActiveStatuses: normalizeAppliedProjectActiveStatuses(
			record.appliedProjectActiveStatuses,
		),
		organizationStatuses: statuses.organizationStatuses,
		documentStatuses: statuses.documentStatuses,
		subordinateCodePrefixes: normalizeSubordinateCodePrefixes(record.subordinateCodePrefixes),
		workLogHeadingLevel: parseWorkLogHeadingLevel(record.workLogHeadingLevel),
		workLogLabel: parseWorkLogLabel(record.workLogLabel),
		workLogDateFormat: parseWorkLogDateFormat(record.workLogDateFormat),
		updateInstalledTemplates: seed.updateInstalledTemplates,
		templateInstallDeclined: seed.templateInstallDeclined,
		hideMechanicalProperties: hideMechanicalPropertiesEnabled(record.hideMechanicalProperties),
		legacyTemplateNoticeRoots: normalizeLegacyTemplateNoticeRoots(
			record.legacyTemplateNoticeRoots,
		),
		templateSeeds: seed.templateSeeds,
	};
}

/** Integers from 1. Anything else starts the sequence at 1. */
export function parseNextTodoId(value: unknown): number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : 1;
}

export class MuseProjectsSettingTab extends PluginSettingTab {
	plugin: MuseProjectsPlugin;
	/** A new status row that is not stored until its value is valid. */
	private pendingStatusRows: Partial<Record<StatusListId, StatusValue>> = {};

	constructor(app: App, plugin: MuseProjectsPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName('Templates path')
			.setDesc(
				'Vault-relative template root. scaffolds/organization/, scaffolds/project/, and scaffolds/document/ hold layout folders; default is the vault default, and its _org.md, _prj.md, or _doc.md is the note. scaffolds/task/ and scaffolds/todo/ hold note templates. bases/ and daily/ are installed in this folder. The path cannot contain [ ] # ^ | " \' or \\. Type to autosuggest folders.',
			)
			.addText((text) => {
				let rejected = false;
				text
					.setPlaceholder('e.g. project-templates')
					.setValue(this.plugin.settings.projectTemplatesPath)
					.onChange(async (value) => {
						const path = value.trim();
						const notice = templatesPathCharacterNotice(path);
						if (notice) {
							if (!rejected) new Notice(notice);
							rejected = true;
							return;
						}
						rejected = false;
						this.plugin.settings.projectTemplatesPath = path;
						await this.plugin.saveSettings();
					});
				new FolderPathSuggest(this.app, text.inputEl, async (folder) => {
					const path = folder.path === '/' || folder.path === '' ? '' : folder.path;
					const notice = templatesPathCharacterNotice(path);
					if (notice) {
						new Notice(notice);
						text.setValue(this.plugin.settings.projectTemplatesPath);
						return;
					}
					this.plugin.settings.projectTemplatesPath = path;
					text.setValue(path);
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Install starting templates')
			.setDesc(
				'Writes template files shipped with the plugin that are missing from the templates folder. Files already in that folder stay. Asks for a folder when Templates path is empty.',
			)
			.addButton((button) =>
				button.setButtonText('Install').onClick(() => {
					void installBundledTemplates(this.plugin).then(() => {
						this.display();
					});
				}),
			);

		new Setting(containerEl)
			.setName('Update installed templates')
			.setDesc(
				'When this is on, replace a template file that still matches the copy this plugin last wrote. Turning this on does that now, and again when the plugin loads. An edited file stays. Off is the default. A file shipped with a newer plugin is added when that file has never been installed in this folder. A file you removed stays removed until you install templates again.',
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.updateInstalledTemplates).onChange(async (value) => {
					this.plugin.settings.updateInstalledTemplates = value;
					await this.plugin.saveSettings();
					if (value) await replaceUnmodifiedTemplates(this.plugin);
				}),
			);

		new Setting(containerEl)
			.setName('Hide mechanical properties')
			.setDesc(
				'When on, opening a Muse note hides machinery in the properties block. Titles, codes, owner, status, and dates stay. Right-click the open note to flip that view until it leaves the note. Off is the default.',
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.hideMechanicalProperties).onChange(async (value) => {
					this.plugin.settings.hideMechanicalProperties = value;
					await this.plugin.saveSettings();
					this.plugin.applyMechanicalPropertyVisibility();
				}),
			);

		new Setting(containerEl)
			.setName('Standard week start')
			.setDesc(
				'Week used by reports that span organizations. An organization report uses that organization’s week start. Monday–Sunday, Sunday–Saturday, or Saturday–Friday. Monday–Sunday is the default when this is unset.',
			)
			.addDropdown((dropdown) => {
				for (const start of WEEK_STARTS) {
					dropdown.addOption(start, WEEK_START_LABELS[start]);
				}
				dropdown.setValue(this.plugin.settings.weekStart).onChange(async (value) => {
					const parsed = parseWeekStart(value);
					if (!parsed) {
						return;
					}
					this.plugin.settings.weekStart = parsed;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Standard duration format')
			.setDesc(
				'How reports that span organizations show durations. An organization report uses that organization’s duration format. Hours and minutes (1:30) is the default when this is unset. Decimal hours are hundredths of an hour (1.50).',
			)
			.addDropdown((dropdown) => {
				for (const format of DURATION_FORMATS) {
					dropdown.addOption(format, DURATION_FORMAT_LABELS[format]);
				}
				dropdown.setValue(this.plugin.settings.durationFormat).onChange(async (value) => {
					const parsed = parseDurationFormat(value);
					if (!parsed) {
						return;
					}
					this.plugin.settings.durationFormat = parsed;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('Standard clock format')
			.setDesc(
				'How reports that span organizations show a clock time. An organization report uses that organization’s clock format. 24-hour (14:30:05) is the default when this is unset. 12-hour prints 2:30:05 PM. Durations use the duration format.',
			)
			.addDropdown((dropdown) => {
				for (const format of CLOCK_FORMATS) {
					dropdown.addOption(format, CLOCK_FORMAT_LABELS[format]);
				}
				dropdown.setValue(this.plugin.settings.clockFormat).onChange(async (value) => {
					const parsed = parseClockFormat(value);
					if (!parsed) {
						return;
					}
					this.plugin.settings.clockFormat = parsed;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName('New tasks are to-dos')
			.setDesc(
				'Default for a new project. While that project’s msprj_prj_task_todo is on, each new task is also a to-do. Off is the default.',
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.taskTodoDefault).onChange(async (value) => {
					this.plugin.settings.taskTodoDefault = value;
					await this.plugin.saveSettings();
				}),
			);

		renderStatusListSettings({
			containerEl,
			current: () => ({
				taskTodoStatuses: this.plugin.settings.taskTodoStatuses,
				projectStatuses: this.plugin.settings.projectStatuses,
				organizationStatuses: this.plugin.settings.organizationStatuses,
				documentStatuses: this.plugin.settings.documentStatuses,
			}),
			pending: this.pendingStatusRows,
			commit: (id, list) => this.commitStatusList(id, list),
			redraw: () => {
				this.display();
			},
			onApplyStatusBases: () => {
				void applyInstalledStatusBases(this.plugin);
			},
		});

		new Setting(containerEl)
			.setName('Next to-do number')
			.setDesc(
				'The next to-do rereads this stored number, takes it, then advances it by one. The file name pads it to five digits.',
			)
			.addText((text) => {
				text
					.setPlaceholder('1')
					.setValue(String(this.plugin.settings.nextTodoId))
					.onChange(async (value) => {
						const parsed = parseNextTodoId(Number(value.trim()));
						if (value.trim() !== String(parsed)) {
							return;
						}
						this.plugin.settings.nextTodoId = parsed;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName('Work log heading level')
			.setDesc('Level of the heading Insert work log heading writes at the cursor. 4 is the default.')
			.addDropdown((dropdown) => {
				for (const level of [1, 2, 3, 4, 5, 6]) {
					dropdown.addOption(String(level), String(level));
				}
				dropdown
					.setValue(String(this.plugin.settings.workLogHeadingLevel))
					.onChange(async (value) => {
						this.plugin.settings.workLogHeadingLevel = parseWorkLogHeadingLevel(Number(value));
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName('Work log label')
			.setDesc('Text before the time stamp. Work Notes is the default. Blank leaves the stamp alone.')
			.addText((text) => {
				text
					.setPlaceholder(DEFAULT_WORK_LOG_LABEL)
					.setValue(this.plugin.settings.workLogLabel)
					.onChange(async (value) => {
						this.plugin.settings.workLogLabel = value;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName('Work log date format')
			.setDesc(
				'Moment format for the work log stamp. YYYY-MM-DD HH:mm is the default. Blank restores that default.',
			)
			.addText((text) => {
				text
					.setPlaceholder(DEFAULT_WORK_LOG_DATE_FORMAT)
					.setValue(this.plugin.settings.workLogDateFormat)
					.onChange(async (value) => {
						this.plugin.settings.workLogDateFormat = parseWorkLogDateFormat(value);
						await this.plugin.saveSettings();
					});
			});

		for (const kind of SUBORDINATES) {
			new Setting(containerEl)
				.setName(`${kind.label} code prefix`)
				.setDesc(
					'Prefix for a new note of this type. The code is the document code, this prefix, and a four-digit sequence. Unique across types. Letters, digits, hyphens, or underscores.',
				)
				.addText((text) => {
					let rejected = false;
					text
						.setPlaceholder(this.plugin.settings.subordinateCodePrefixes[kind.id])
						.setValue(this.plugin.settings.subordinateCodePrefixes[kind.id])
						.onChange(async (value) => {
							const prefix = normalizeProjectCode(value);
							const error = !prefix ? 'Prefix is required.' : identifierCodeError(prefix);
							if (error) {
								if (!rejected) new Notice(error);
								rejected = true;
								return;
							}
							const taken = SUBORDINATES.find(
								(other) =>
									other.id !== kind.id &&
									this.plugin.settings.subordinateCodePrefixes[other.id] === prefix,
							);
							if (taken) {
								if (!rejected) new Notice(`Prefix ${prefix} is already used by ${taken.label}.`);
								rejected = true;
								return;
							}
							rejected = false;
							this.plugin.settings.subordinateCodePrefixes = {
								...this.plugin.settings.subordinateCodePrefixes,
								[kind.id]: prefix,
							};
							await this.plugin.saveSettings();
						});
				});
		}
	}

	private async commitStatusList(
		id: StatusListId,
		list: readonly StatusValue[],
	): Promise<boolean> {
		const error = statusListError(list);
		if (error) {
			new Notice(error);
			return false;
		}
		this.plugin.settings[id] = list.map((item) => ({
			value: item.value.trim(),
			type: item.type,
			cycles: item.type === 'cancelled' ? false : item.cycles,
		}));
		await this.plugin.saveSettings();
		if (id === 'taskTodoStatuses') {
			refreshTaskControls();
			refreshTaskEditors();
		}
		return true;
	}
}
