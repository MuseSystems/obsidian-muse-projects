import { parseStamp } from './stamps';
import { openEntry, todoHeadingText, type TimeEntry, type TimeEntryRead } from './timeEntries';

export interface ClockTodoRef {
	code: string;
	title: string;
}

/** Close the open interval with this id. The file is left unchanged when the row is gone or the stamp is not later. */
export function closeOpenInterval(
	entries: TimeEntry[],
	id: string,
	stamp: string,
	code: string,
): TimeEntryRead {
	const index = entries.findIndex((entry) => entry.id === id && entry.end === null);
	const row = index >= 0 ? entries[index] : undefined;
	if (!row) {
		return { ok: false, reason: 'Open interval changed. Nothing written.' };
	}
	if (!stampIsAfter(row.start, stamp)) {
		return { ok: false, reason: notBeforeMessage(code, row.start, stamp) };
	}
	const next = entries.slice();
	next[index] = { ...row, end: stamp };
	return { ok: true, entries: next };
}

/** Close the open interval and append a new one at the same stamp, with the to-do's ref and note. */
export function switchOpenInterval(
	entries: TimeEntry[],
	id: string,
	stamp: string,
	code: string,
	todo: ClockTodoRef,
): TimeEntryRead {
	const closed = closeOpenInterval(entries, id, stamp, code);
	if (!closed.ok) {
		return closed;
	}
	return appendOpenInterval(closed.entries, stamp, code, todo);
}

/** True when the open interval's ref is this to-do code. */
export function openRefMatchesTodo(openRef: string | undefined, todoCode: string): boolean {
	return openRef !== undefined && openRef === todoCode;
}

/** Append one open interval. Refuses when the list already has one. */
export function appendOpenInterval(
	entries: TimeEntry[],
	stamp: string,
	code: string,
	todo?: ClockTodoRef,
): TimeEntryRead {
	if (entries.some((entry) => entry.end === null)) {
		return { ok: false, reason: `${code} already has an open interval. Nothing written.` };
	}
	const next = openEntry(stamp);
	if (todo) {
		next.ref = todo.code;
		next.note = todoHeadingText(todo.code, todo.title);
		next.keyOrder = ['id', 'start', 'end', 'note', 'ref'];
	}
	return { ok: true, entries: [...entries, next] };
}

export function notBeforeMessage(code: string, start: string, stamp: string): string {
	return `Open clock on ${code} starts at ${start}, which is not before ${stamp}. Nothing written.`;
}

function stampIsAfter(start: string, stamp: string): boolean {
	const opened = parseStamp(start);
	const closed = parseStamp(stamp);
	return Boolean(opened && closed && opened.instant < closed.instant);
}
