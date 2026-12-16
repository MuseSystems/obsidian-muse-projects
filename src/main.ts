import { moment, Plugin } from 'obsidian';
import { ClockStatus } from './clockStatus';
import { ClockWatch } from './clockWatch';
import { scheduleEnsureObjectIds } from './ensureObjectIds';
import { runClockIn, runClockOut } from './clockFlow';
import { runEditTime } from './editTimeModal';
import { registerFolderContextMenu } from './folderContextMenu';
import { promptNewOrganization } from './newOrganizationFlow';
import { runNewProjectFlow } from './newProjectFlow';
import { runNewTaskFlow } from './newTaskFlow';
import { documentFlowContextFromNote, runNewDocumentFlow } from './newDocumentFlow';
import { runNewOrgResourceFlow } from './newOrgResourceFlow';
import { runNewSubordinateFlow } from './newSubordinateFlow';
import { runNewTodoFlow } from './newTodoFlow';
import { registerOutsideCreate } from './outsideCreate';
import { ORG_RESOURCES } from './orgResources';
import { SUBORDINATES } from './subordinates';
import { ensureMsprjPropertyTypes } from './propertyTypes';
import {
	applyOpenMechanicalProperties,
	startMechanicalPropertyVisibility,
} from './propertyVisibility';
import { runRepairReferences } from './repairReferences';
import { installBundledTemplates, offerBundledTemplates } from './seedTemplates';
import {
	MuseProjectsSettings,
	MuseProjectsSettingTab,
	normalizeSettings,
} from './settings';
import { startTaskListSync } from './taskListSync';
import { TaskHost } from './taskSurface';
import { TASK_CARDS_VIEW, TaskCardsBasesView } from './taskCardsView';
import { TIME_REPORT_LANGUAGE } from './timeReport';
import { TimeReportBlock } from './timeReportBlock';
import { formatWorkLogHeading, workLogInsertText } from './workLog';

export default class MuseProjectsPlugin extends Plugin {
	settings!: MuseProjectsSettings;
	clockWatch!: ClockWatch;
	taskHost!: TaskHost;
	templateSeedTask: Promise<void> | null = null;
	private readonly timeReportListeners = new Set<() => void>();

	async onload() {
		await this.loadSettings();
		this.addSettingTab(new MuseProjectsSettingTab(this.app, this));
		scheduleEnsureObjectIds(this, () => this.settings.projectTemplatesPath);
		startTaskListSync(
			this,
			() => this.settings.projectTemplatesPath,
			() => this.settings.taskTodoStatuses,
		);

		this.addCommand({
			id: 'new-organization',
			name: 'New Organization',
			callback: () => {
				void promptNewOrganization(this.app, {
					openNote: true,
					templatesPath: this.settings.projectTemplatesPath,
					weekStart: this.settings.weekStart,
					durationFormat: this.settings.durationFormat,
					clockFormat: this.settings.clockFormat,
				});
			},
		});

		this.addCommand({
			id: 'new-project',
			name: 'New Project',
			callback: () => {
				void runNewProjectFlow(this);
			},
		});

		this.addCommand({
			id: 'new-task',
			name: 'New Task',
			callback: () => {
				void runNewTaskFlow(this);
			},
		});

		this.addCommand({
			id: 'new-todo',
			name: 'New To-Do',
			callback: () => {
				void runNewTodoFlow(this);
			},
		});

		this.addCommand({
			id: 'new-document',
			name: 'New Document',
			callback: () => {
				const file = this.app.workspace.getActiveFile();
				const templatesPath = this.settings.projectTemplatesPath;
				void runNewDocumentFlow(
					this.app,
					templatesPath,
					file ? documentFlowContextFromNote(this.app, file, templatesPath) : {},
				);
			},
		});

		for (const kind of ORG_RESOURCES) {
			this.addCommand({
				id: `new-${kind.id}`,
				name: `New ${kind.label}`,
				callback: () => {
					void runNewOrgResourceFlow(this, kind.id);
				},
			});
		}

		for (const kind of SUBORDINATES) {
			this.addCommand({
				id: `new-${kind.id}`,
				name: `New ${kind.label}`,
				callback: () => {
					void runNewSubordinateFlow(this, kind.id);
				},
			});
		}

		this.addCommand({
			id: 'install-templates',
			name: 'Install starting templates',
			callback: () => {
				void installBundledTemplates(this);
			},
		});

		this.addCommand({
			id: 'repair-references',
			name: 'Repair references',
			callback: () => {
				void runRepairReferences(this.app, this.settings.projectTemplatesPath);
			},
		});

		this.addCommand({
			id: 'clock-in',
			name: 'Clock in',
			callback: () => {
				void runClockIn(this);
			},
		});

		this.addCommand({
			id: 'clock-out',
			name: 'Clock out',
			callback: () => {
				void runClockOut(this);
			},
		});

		this.addCommand({
			id: 'edit-time',
			name: 'Edit time',
			callback: () => {
				void runEditTime(this);
			},
		});

		this.addCommand({
			id: 'insert-work-log-heading',
			name: 'Insert work log heading',
			editorCallback: (editor) => {
				const cursor = editor.getCursor();
				const heading = formatWorkLogHeading({
					level: this.settings.workLogHeadingLevel,
					label: this.settings.workLogLabel,
					stamp: moment().format(this.settings.workLogDateFormat),
				});
				const text = workLogInsertText(heading, cursor.ch);
				editor.replaceRange(text, cursor);
				const lines = text.split('\n');
				editor.setCursor({
					line: cursor.line + lines.length - 1,
					ch: lines[lines.length - 1]?.length ?? 0,
				});
			},
		});

		registerFolderContextMenu(this);
		registerOutsideCreate(this);
		startMechanicalPropertyVisibility(this);
		this.clockWatch = new ClockWatch(this);
		new ClockStatus(this);
		this.taskHost = new TaskHost(this);
		this.taskHost.start();
		this.clockWatch.start();
		this.registerBasesView(TASK_CARDS_VIEW, {
			name: 'Task cards',
			icon: 'layout-grid',
			factory: (controller, containerEl) => new TaskCardsBasesView(controller, containerEl, this),
		});
		this.registerMarkdownCodeBlockProcessor(TIME_REPORT_LANGUAGE, (source, el, ctx) => {
			ctx.addChild(new TimeReportBlock(el, source, ctx, this));
		});
		this.app.workspace.onLayoutReady(() => {
			void ensureMsprjPropertyTypes(this.app).catch((err) => {
				console.error('Muse Projects: property types', err);
			});
			void offerBundledTemplates(this);
		});
	}

	onunload() {}

	subscribeTimeReports(listener: () => void): () => void {
		this.timeReportListeners.add(listener);
		return () => {
			this.timeReportListeners.delete(listener);
		};
	}

	refreshTimeReports(): void {
		for (const listener of [...this.timeReportListeners]) listener();
	}

	/** Apply Hide mechanical properties to open notes. A flip on an open view still wins. */
	applyMechanicalPropertyVisibility(): void {
		applyOpenMechanicalProperties(this);
	}

	async loadSettings() {
		this.settings = normalizeSettings(await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
