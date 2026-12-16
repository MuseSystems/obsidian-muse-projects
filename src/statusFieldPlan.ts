/**
 * Trimmed status text for a menu, or null when this note is not that kind.
 * Empty when the property is missing or not a string.
 * A note under the templates path is not that kind.
 */
export function menuStatusText(args: {
	extension: string;
	underTemplates: boolean;
	archetype: unknown;
	matches: (value: unknown) => boolean;
	raw: unknown;
}): string | null {
	if (args.extension !== 'md') return null;
	if (args.underTemplates) return null;
	if (!args.matches(args.archetype)) return null;
	return typeof args.raw === 'string' ? args.raw.trim() : '';
}

/** Write one status string. An equal value is left as stored. */
export function assignStatusField(
	fm: Record<string, unknown>,
	property: string,
	status: string,
): void {
	if (fm[property] === status) return;
	fm[property] = status;
}
