export const DEFAULT_WORK_LOG_HEADING_LEVEL = 4;
export const DEFAULT_WORK_LOG_LABEL = 'Work Notes';
export const DEFAULT_WORK_LOG_DATE_FORMAT = 'YYYY-MM-DD HH:mm';

/** Integers 1 through 6. Anything else is level 4. */
export function parseWorkLogHeadingLevel(value: unknown): number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6
		? value
		: DEFAULT_WORK_LOG_HEADING_LEVEL;
}

/** A string, including blank. A missing value is the default label. */
export function parseWorkLogLabel(value: unknown): string {
	return typeof value === 'string' ? value : DEFAULT_WORK_LOG_LABEL;
}

/** A non-blank format string. Blank and non-strings use the default. */
export function parseWorkLogDateFormat(value: unknown): string {
	if (typeof value !== 'string') return DEFAULT_WORK_LOG_DATE_FORMAT;
	const trimmed = value.trim();
	return trimmed ? trimmed : DEFAULT_WORK_LOG_DATE_FORMAT;
}

/** One ATX heading. A blank label leaves the stamp alone. */
export function formatWorkLogHeading(args: {
	level: number;
	label: string;
	stamp: string;
}): string {
	const level = parseWorkLogHeadingLevel(args.level);
	const label = args.label.trim();
	const body = label ? `${label}: ${args.stamp}` : args.stamp;
	return `${'#'.repeat(level)} ${body}`;
}

/**
 * Text to insert at a cursor.
 * A cursor past column 0 starts the heading on the next line.
 * The insertion ends on a new line so typing continues under the heading.
 */
export function workLogInsertText(heading: string, cursorCh: number): string {
	const lead = cursorCh > 0 ? '\n' : '';
	return `${lead}${heading}\n`;
}
