import { Notice, Setting } from 'obsidian';
import {
	STATUS_FUNCTIONAL_TYPES,
	copyStatusList,
	isStatusFunctionalType,
	type StatusFunctionalType,
	type StatusListId,
	type StatusValue,
	statusValueError,
} from './statusLists';

const STATUS_LIST_FIELDS: { id: StatusListId; name: string; desc: string }[] = [
	{
		id: 'taskTodoStatuses',
		name: 'Task and to-do statuses',
		desc: 'Menu order. Cycle is the mark-click order. A cancelled value does not cycle. An empty status on create uses the first cycling value. If none cycle, the empty status stays empty. Completed and cancelled strike the title and stamp the completed date. A value is unique in this list, not empty, and cannot contain a double quote.',
	},
	{
		id: 'projectStatuses',
		name: 'Project statuses',
		desc: 'File menu and editor menu on a project note, in this order. No mark and no click cycle. The cycle flag is stored and does not change the menu. A value is unique in this list, not empty, and cannot contain a double quote.',
	},
	{
		id: 'organizationStatuses',
		name: 'Organization statuses',
		desc: 'File menu and editor menu on an organization note, in this order. No mark and no click cycle. The cycle flag is stored and does not change the menu. A value is unique in this list, not empty, and cannot contain a double quote.',
	},
	{
		id: 'documentStatuses',
		name: 'Document statuses',
		desc: 'File menu and editor menu on a document root, in this order. Subordinates are not included. No mark and no click cycle. The cycle flag is stored and does not change the menu. A value is unique in this list, not empty, and cannot contain a double quote.',
	},
];

export function renderStatusListSettings(args: {
	containerEl: HTMLElement;
	current: () => Record<StatusListId, readonly StatusValue[]>;
	pending: Partial<Record<StatusListId, StatusValue>>;
	commit: (id: StatusListId, list: readonly StatusValue[]) => Promise<boolean>;
	redraw: () => void;
	onApplyStatusBases: () => void;
}): void {
	const { containerEl, current, pending, commit, redraw, onApplyStatusBases } = args;
	for (const field of STATUS_LIST_FIELDS) {
		new Setting(containerEl).setName(field.name).setDesc(field.desc).setHeading();
		const list = () => current()[field.id];
		const initial = list();
		for (let index = 0; index < initial.length; index++) {
			const item = initial[index];
			if (!item) continue;
			addStatusRow(containerEl, item, {
				name: item.value,
				others: () => list().filter((_, i) => i !== index).map((row) => row.value),
				canMoveUp: index > 0,
				canMoveDown: index < initial.length - 1,
				revertInvalid: true,
				onEdit: () => {},
				onCommitValue: async (value) => {
					const live = list();
					const row = live[index];
					if (!row || value === row.value) return true;
					const next = copyStatusList(live);
					const target = next[index];
					if (!target) return false;
					target.value = value;
					return commit(field.id, next);
				},
				onType: (type) => {
					const live = list();
					const next = copyStatusList(live);
					const row = next[index];
					if (!row) return;
					row.type = type;
					void commit(field.id, next);
				},
				onCycles: (cycles) => {
					const live = list();
					const next = copyStatusList(live);
					const row = next[index];
					if (!row) return;
					row.cycles = cycles;
					void commit(field.id, next);
				},
				onMove: (delta) => {
					const next = moveStatusRow(list(), index, delta);
					if (!next) return;
					void commit(field.id, next).then((ok) => {
						if (ok) redraw();
					});
				},
				onDelete: () => {
					void commit(
						field.id,
						list().filter((_, i) => i !== index),
					).then((ok) => {
						if (ok) redraw();
					});
				},
			});
		}
		const draft = pending[field.id];
		if (draft) {
			addStatusRow(containerEl, draft, {
				name: 'New status',
				others: () => list().map((row) => row.value),
				canMoveUp: false,
				canMoveDown: false,
				revertInvalid: false,
				onEdit: (value) => {
					draft.value = value;
				},
				onCommitValue: async (value) => {
					const ok = await commit(field.id, [
						...copyStatusList(list()),
						{ value, type: draft.type, cycles: draft.cycles },
					]);
					if (!ok) return false;
					delete pending[field.id];
					redraw();
					return true;
				},
				onType: (type) => {
					draft.type = type;
				},
				onCycles: (cycles) => {
					draft.cycles = cycles;
				},
				onMove: () => {},
				onDelete: () => {
					delete pending[field.id];
					redraw();
				},
			});
		}
		new Setting(containerEl).addButton((button) =>
			button.setButtonText('Add status').onClick(() => {
				if (pending[field.id]) return;
				pending[field.id] = { value: '', type: 'inactive', cycles: false };
				redraw();
			}),
		);
		if (field.id === 'taskTodoStatuses') {
			new Setting(containerEl)
				.setName('Apply to installed bases')
				.setDesc(
					'Writes the task and to-do status comparisons in the bases under the templates path, and the active comparison in active-projects.base from the project list. Open filters exclude completed and cancelled by inequality. The active-projects report then uses the active project values. Grouping stays on the status text. The seed hash stays the shipped hash, so those files count as edited. Pressing again rewrites the same comparisons. Saving a status list does not write base files or the report comparison.',
				)
				.addButton((button) =>
					button.setButtonText('Apply').onClick(() => {
						onApplyStatusBases();
					}),
				);
		}
	}
}

function addStatusRow(
	containerEl: HTMLElement,
	item: StatusValue,
	options: {
		name: string;
		others: () => readonly string[];
		canMoveUp: boolean;
		canMoveDown: boolean;
		revertInvalid: boolean;
		onEdit: (value: string) => void;
		onCommitValue: (value: string) => Promise<boolean>;
		onType: (type: StatusFunctionalType) => void;
		onCycles: (cycles: boolean) => void;
		onMove: (delta: -1 | 1) => void;
		onDelete: () => void;
	},
): void {
	let rowType = item.type;
	let cycleToggle: {
		setValue: (value: boolean) => void;
		setDisabled: (disabled: boolean) => void;
		setTooltip: (tooltip: string) => void;
	} | null = null;
	const setting = new Setting(containerEl)
		.setName(options.name)
		.addText((text) => {
			let rejected = false;
			let committedValue = item.value;
			text.setPlaceholder('status').setValue(item.value);
			text.onChange((value) => {
				rejected = false;
				options.onEdit(value);
			});
			const commitValue = (): void => {
				const raw = text.inputEl.value;
				if (!raw.trim() && !options.revertInvalid) {
					options.onDelete();
					return;
				}
				const error = statusValueError(raw, options.others());
				if (error) {
					if (raw.trim() && !rejected) new Notice(error);
					rejected = raw.trim() !== '';
					if (options.revertInvalid) text.setValue(committedValue);
					return;
				}
				rejected = false;
				const value = raw.trim();
				void options.onCommitValue(value).then((ok) => {
					if (!ok) return;
					committedValue = value;
					if (options.revertInvalid) setting.setName(value);
				});
			};
			const rowEl = text.inputEl.closest('.setting-item');
			if (rowEl instanceof HTMLElement) {
				rowEl.addEventListener('focusout', (evt: FocusEvent) => {
					const next = evt.relatedTarget;
					const stays = next instanceof Node && rowEl.contains(next);
					const actionEl =
						stays && next instanceof Element ? next.closest('[data-action]') : null;
					const action = actionEl instanceof HTMLElement ? actionEl.dataset.action : undefined;
					if (stays && !action) return;
					if (action === 'remove' && !options.revertInvalid) return;
					commitValue();
				});
			}
			text.inputEl.addEventListener('keydown', (evt) => {
				if (evt.key !== 'Enter') return;
				evt.preventDefault();
				text.inputEl.blur();
			});
		})
		.addDropdown((dropdown) => {
			for (const type of STATUS_FUNCTIONAL_TYPES) dropdown.addOption(type, type);
			dropdown.setValue(item.type).onChange((value) => {
				if (!isStatusFunctionalType(value)) return;
				rowType = value;
				if (value === 'cancelled') {
					cycleToggle?.setValue(false);
					cycleToggle?.setDisabled(true);
					cycleToggle?.setTooltip('Cancelled does not cycle');
					options.onCycles(false);
				} else {
					cycleToggle?.setDisabled(false);
					cycleToggle?.setTooltip('Cycle');
				}
				options.onType(value);
			});
		})
		.addToggle((toggle) => {
			cycleToggle = toggle;
			const cancelled = item.type === 'cancelled';
			toggle.setTooltip(cancelled ? 'Cancelled does not cycle' : 'Cycle');
			toggle.setValue(cancelled ? false : item.cycles);
			toggle.setDisabled(cancelled);
			toggle.onChange((value) => {
				if (rowType === 'cancelled') return;
				options.onCycles(value);
			});
		})
		.addExtraButton((button) => {
			button.extraSettingsEl.dataset.action = 'up';
			button
				.setIcon('arrow-up')
				.setTooltip('Move up')
				.setDisabled(!options.canMoveUp)
				.onClick(() => {
					options.onMove(-1);
				});
		})
		.addExtraButton((button) => {
			button.extraSettingsEl.dataset.action = 'down';
			button
				.setIcon('arrow-down')
				.setTooltip('Move down')
				.setDisabled(!options.canMoveDown)
				.onClick(() => {
					options.onMove(1);
				});
		})
		.addExtraButton((button) => {
			button.extraSettingsEl.dataset.action = 'remove';
			button
				.setIcon('trash')
				.setTooltip('Remove')
				.onClick(() => {
					options.onDelete();
				});
		});
}

function moveStatusRow(
	list: readonly StatusValue[],
	index: number,
	delta: -1 | 1,
): StatusValue[] | null {
	const nextIndex = index + delta;
	if (nextIndex < 0 || nextIndex >= list.length) return null;
	const copy = copyStatusList(list);
	const row = copy[index];
	const swap = copy[nextIndex];
	if (!row || !swap) return null;
	copy[index] = swap;
	copy[nextIndex] = row;
	return copy;
}
