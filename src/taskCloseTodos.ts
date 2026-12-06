import { App, Modal, Setting, TFile } from 'obsidian';
import { MSPRJ_TSK_CODE, MSPRJ_TSK_TITLE } from './constants';
import type MuseProjectsPlugin from './main';
import { isTerminalStatus } from './taskStatuses';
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
): TodoNoteRef[] {
	const found: TodoNoteRef[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		const todo = todoNoteFromFile(app, file, templatesPath);
		if (!todo || isTerminalStatus(todo.status)) continue;
		const owner = owningTaskOfTodo(app, file, templatesPath);
		if (owner?.file.path === task.path) found.push(todo);
	}
	found.sort((a, b) => a.code.localeCompare(b.code) || a.file.path.localeCompare(b.file.path));
	return found;
}

type CloseChoice = 'leave' | 'done' | 'cancelled';

function promptOpenTodos(
	app: App,
	taskLabel: string,
	todos: readonly TodoNoteRef[],
): Promise<CloseChoice> {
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
							.onClick(() => this.finish('leave')),
					)
					.addButton((btn) =>
						btn.setButtonText('Mark all done').onClick(() => this.finish('done')),
					)
					.addButton((btn) =>
						btn.setButtonText('Cancel all').onClick(() => this.finish('cancelled')),
					);
			}

			onClose(): void {
				if (!this.settled) {
					this.settled = true;
					resolve('leave');
				}
			}

			private finish(choice: CloseChoice): void {
				if (this.settled) return;
				this.settled = true;
				resolve(choice);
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
	if (!isTerminalStatus(status)) return;
	const templatesPath = plugin.settings.projectTemplatesPath;
	const open = openTodosOwnedBy(plugin.app, file, templatesPath);
	if (open.length === 0) return;
	const fm = plugin.app.metadataCache.getFileCache(file)?.frontmatter;
	const code = typeof fm?.[MSPRJ_TSK_CODE] === 'string' ? fm[MSPRJ_TSK_CODE].trim() : '';
	const title = typeof fm?.[MSPRJ_TSK_TITLE] === 'string' ? fm[MSPRJ_TSK_TITLE].trim() : '';
	const label = code && title ? `${code} - ${title}` : code || title || file.basename;
	const choice = await promptOpenTodos(plugin.app, label, open);
	if (choice === 'leave') return;
	for (const todo of open) {
		await writeTodoStatus(plugin.app, todo.file, choice);
	}
}
