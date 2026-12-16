import { App, Modal, Notice, Setting, TFile } from 'obsidian';
import { MSPRJ_TSK_CODE, MSPRJ_TSK_TITLE } from './constants';
import type MuseProjectsPlugin from './main';
import type { StatusValue } from './statusLists';
import { closeButtonStatus, isTerminalStatus } from './taskStatuses';
import { owningTaskOfTodo, todoNoteFromFile, writeTodoStatus, type TodoNoteRef } from './todoNote';

const controlWrites = new Set<string>();

export function markControlTaskStatusWrite(path: string): void {
	controlWrites.add(path);
}

export function takeControlTaskStatusWrite(path: string): boolean {
	if (!controlWrites.has(path)) return false;
	controlWrites.delete(path);
	return true;
}

export function openTodosOwnedBy(
	app: App,
	task: TFile,
	templatesPath: string,
	statuses: readonly StatusValue[],
): TodoNoteRef[] {
	const found: TodoNoteRef[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		const todo = todoNoteFromFile(app, file, templatesPath);
		if (!todo || isTerminalStatus(todo.status, statuses)) continue;
		const owner = owningTaskOfTodo(app, file, templatesPath);
		if (owner?.file.path === task.path) found.push(todo);
	}
	found.sort((a, b) => a.code.localeCompare(b.code) || a.file.path.localeCompare(b.file.path));
	return found;
}

const CLOSE_BUTTON_MISSING: Record<'completed' | 'cancelled', string> = {
	completed: 'No cycling completed status is configured. Open to-dos were left unchanged.',
	cancelled: 'No cancelled status is configured. Open to-dos were left unchanged.',
};

function promptOpenTodos(
	app: App,
	taskLabel: string,
	todos: readonly TodoNoteRef[],
	statuses: readonly StatusValue[],
): Promise<string | null> {
	return new Promise((resolve) => {
		const modal = new (class extends Modal {
			private settled = false;

			onOpen(): void {
				this.setTitle('Open to-dos');
				this.contentEl.createEl('p', {
					text: `${taskLabel} has open to-dos.`,
				});
				const list = this.contentEl.createEl('ul');
				for (const todo of todos) {
					const label = todo.code ? `${todo.code} - ${todo.title}` : todo.title;
					list.createEl('li', { text: label });
				}
				new Setting(this.contentEl)
					.addButton((btn) =>
						btn
							.setButtonText('Leave open')
							.setCta()
							.onClick(() => this.finish(null)),
					)
					.addButton((btn) =>
						btn.setButtonText('Mark all done').onClick(() => this.choose('completed')),
					)
					.addButton((btn) =>
						btn.setButtonText('Cancel all').onClick(() => this.choose('cancelled')),
					);
			}

			onClose(): void {
				if (!this.settled) {
					this.settled = true;
					resolve(null);
				}
			}

			private choose(kind: 'completed' | 'cancelled'): void {
				const status = closeButtonStatus(statuses, kind);
				if (!status) {
					new Notice(CLOSE_BUTTON_MISSING[kind]);
					return;
				}
				this.finish(status);
			}

			private finish(status: string | null): void {
				if (this.settled) return;
				this.settled = true;
				resolve(status);
				this.close();
			}
		})(app);
		modal.open();
	});
}

/** After a Muse task-control status write, ask about open owned to-dos when the task is terminal. */
export async function askAboutOpenTodosOnClose(
	plugin: MuseProjectsPlugin,
	file: TFile,
	status: string,
): Promise<void> {
	const statuses = plugin.settings.taskTodoStatuses;
	if (!isTerminalStatus(status, statuses)) return;
	const templatesPath = plugin.settings.projectTemplatesPath;
	const open = openTodosOwnedBy(plugin.app, file, templatesPath, statuses);
	if (open.length === 0) return;
	const fm = plugin.app.metadataCache.getFileCache(file)?.frontmatter;
	const code = typeof fm?.[MSPRJ_TSK_CODE] === 'string' ? fm[MSPRJ_TSK_CODE].trim() : '';
	const title = typeof fm?.[MSPRJ_TSK_TITLE] === 'string' ? fm[MSPRJ_TSK_TITLE].trim() : '';
	const label = code && title ? `${code} - ${title}` : code || title || file.basename;
	const written = await promptOpenTodos(plugin.app, label, open, statuses);
	if (!written) return;
	for (const todo of open) {
		await writeTodoStatus(plugin.app, todo.file, written);
	}
}
