import type { Menu } from 'obsidian';
import type { StatusValue } from './statusLists';

/** One menu row per status, in list order. An unknown current value stays checked and disabled. */
export function addStatusChoiceItems(
	menu: Menu,
	statuses: readonly StatusValue[],
	current: string,
	write: (status: string) => void,
): void {
	const text = current.trim();
	const known = statuses.some((status) => status.value === text);
	if (!known) {
		menu.addItem((item) => {
			item.setTitle(current || '(empty)');
			item.setChecked(true);
			item.setDisabled(true);
		});
	}
	for (const status of statuses) {
		menu.addItem((item) => {
			item.setTitle(status.value);
			item.setChecked(status.value === text);
			item.onClick(() => {
				write(status.value);
			});
		});
	}
}
