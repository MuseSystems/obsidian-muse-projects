import {
	statusTypeBehavior,
	type StatusMark,
	type StatusValue,
} from './statusLists';

export interface TaskStatusPresentation {
	text: string;
	known: boolean;
	mark: StatusMark | 'unknown';
	strike: boolean;
	/** Null when the value is not in the status list. */
	color: string | null;
}

function statusText(status: unknown): string {
	return typeof status === 'string' ? status.trim() : '';
}

/** A cancelled value stays off the mark click even when the stored flag is set. */
function cyclesInClick(item: StatusValue): boolean {
	return item.cycles && item.type !== 'cancelled';
}

/**
 * First cycling value.
 * Empty when the list has no cycling value. Callers do not write a substitute.
 * A cancelled value is not cycling.
 */
export function firstCycledStatus(list: readonly StatusValue[]): string {
	for (const status of list) {
		if (cyclesInClick(status)) return status.value;
	}
	return '';
}

/**
 * String a close button writes.
 * Completed uses the first cycling value of that type, in list order.
 * Cancelled uses the first value of that type, in list order. The cycle flag is ignored.
 * Empty when the list has no such value. Callers write no substitute.
 */
export function closeButtonStatus(
	list: readonly StatusValue[],
	kind: 'completed' | 'cancelled',
): string {
	for (const item of list) {
		if (item.type !== kind) continue;
		if (kind === 'completed' && !cyclesInClick(item)) continue;
		return item.value;
	}
	return '';
}

/** True when the value is in the list and its type is completed or cancelled. */
export function isTerminalStatus(status: unknown, list: readonly StatusValue[]): boolean {
	const text = statusText(status);
	return list.some((item) => item.value === text && statusTypeBehavior(item.type).terminal);
}

/**
 * Mark, strike, and color follow the value's type.
 * A value that is not in the list is unknown. The text is the trimmed stored string.
 */
export function taskStatusPresentation(
	status: unknown,
	list: readonly StatusValue[],
): TaskStatusPresentation {
	const text = statusText(status);
	for (const item of list) {
		if (item.value === text) {
			const behavior = statusTypeBehavior(item.type);
			return {
				text,
				known: true,
				mark: behavior.mark,
				strike: behavior.strike,
				color: behavior.color,
			};
		}
	}
	return { text, known: false, mark: 'unknown', strike: false, color: null };
}

/**
 * Next status for a mark click.
 * A cycling value advances, wrapping to the first cycling value.
 * Any other value enters the cycle at the first cycling value.
 * When none cycle, the current text is returned.
 */
export function nextCycledStatus(status: unknown, list: readonly StatusValue[]): string {
	const text = statusText(status);
	const cycling = list.filter((item) => cyclesInClick(item));
	const first = cycling[0]?.value ?? '';
	if (!first) return text;
	const index = cycling.findIndex((item) => item.value === text);
	if (index < 0) return first;
	return cycling[(index + 1) % cycling.length]?.value ?? first;
}
