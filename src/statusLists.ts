/** Functional type. The application acts on the type. The value is the stored status and the menu label. */
export const STATUS_FUNCTIONAL_TYPES = [
	'inactive',
	'active',
	'waiting',
	'completed',
	'cancelled',
] as const;

export type StatusFunctionalType = (typeof STATUS_FUNCTIONAL_TYPES)[number];

/** How the task control draws a functional type. */
export type StatusMark = 'open' | 'active' | 'blocked' | 'done' | 'cancelled';

export interface StatusTypeBehavior {
	mark: StatusMark;
	/** Title is struck through. */
	strike: boolean;
	/** Entering this type stamps the completed date. Leaving it clears that date. */
	terminal: boolean;
	/** Written onto the control as `--msprj-status-color`. */
	color: string;
}

const TYPE_BEHAVIOR: Record<StatusFunctionalType, StatusTypeBehavior> = {
	inactive: {
		mark: 'open',
		strike: false,
		terminal: false,
		color: 'var(--msprj-status-backlog)',
	},
	active: {
		mark: 'active',
		strike: false,
		terminal: false,
		color: 'var(--msprj-status-active)',
	},
	waiting: {
		mark: 'blocked',
		strike: false,
		terminal: false,
		color: 'var(--msprj-status-blocked)',
	},
	completed: {
		mark: 'done',
		strike: true,
		terminal: true,
		color: 'var(--msprj-status-done)',
	},
	cancelled: {
		mark: 'cancelled',
		strike: true,
		terminal: true,
		color: 'var(--msprj-status-cancelled)',
	},
};

export function isStatusFunctionalType(value: unknown): value is StatusFunctionalType {
	return (
		typeof value === 'string' &&
		(STATUS_FUNCTIONAL_TYPES as readonly string[]).includes(value)
	);
}

export function statusTypeBehavior(type: StatusFunctionalType): StatusTypeBehavior {
	return TYPE_BEHAVIOR[type];
}

export interface StatusValue {
	/** Stored status and menu label. Unique in its list. */
	value: string;
	type: StatusFunctionalType;
	/**
	 * A mark click advances through values with this set, in list order.
	 * A cancelled value does not cycle. Stored true is forced off.
	 */
	cycles: boolean;
}

/**
 * Starting task and to-do list.
 * `backlog`, `active`, and `done` cycle. `blocked` and `cancelled` do not.
 */
export const DEFAULT_TASK_TODO_STATUSES: readonly StatusValue[] = [
	{ value: 'backlog', type: 'inactive', cycles: true },
	{ value: 'active', type: 'active', cycles: true },
	{ value: 'blocked', type: 'waiting', cycles: false },
	{ value: 'done', type: 'completed', cycles: true },
	{ value: 'cancelled', type: 'cancelled', cycles: false },
];

/**
 * Starting project list. Cycle is off on every value.
 * The file menu and the editor menu read the stored project list.
 * There is no project click cycle.
 */
export const DEFAULT_PROJECT_STATUSES: readonly StatusValue[] = [
	{ value: 'proposal', type: 'inactive', cycles: false },
	{ value: 'pipeline', type: 'inactive', cycles: false },
	{ value: 'active', type: 'active', cycles: false },
	{ value: 'on-hold', type: 'waiting', cycles: false },
	{ value: 'complete', type: 'completed', cycles: false },
	{ value: 'cancelled', type: 'cancelled', cycles: false },
];

/**
 * Starting organization list. Cycle is off on every value.
 * The file menu and the editor menu read the stored organization list.
 * There is no organization click cycle.
 */
export const DEFAULT_ORGANIZATION_STATUSES: readonly StatusValue[] = [
	{ value: 'prospect', type: 'inactive', cycles: false },
	{ value: 'active', type: 'active', cycles: false },
	{ value: 'dormant', type: 'waiting', cycles: false },
	{ value: 'closed', type: 'completed', cycles: false },
	{ value: 'cancelled', type: 'cancelled', cycles: false },
];

/**
 * Starting document list. Cycle is off on every value.
 * The file menu and the editor menu on a document root read the stored document list.
 * There is no document click cycle.
 */
export const DEFAULT_DOCUMENT_STATUSES: readonly StatusValue[] = [
	{ value: 'draft', type: 'inactive', cycles: false },
	{ value: 'current', type: 'active', cycles: false },
	{ value: 'in-review', type: 'waiting', cycles: false },
	{ value: 'accepted', type: 'completed', cycles: false },
	{ value: 'withdrawn', type: 'cancelled', cycles: false },
];

export const STATUS_LIST_IDS = [
	'taskTodoStatuses',
	'projectStatuses',
	'organizationStatuses',
	'documentStatuses',
] as const;

export type StatusListId = (typeof STATUS_LIST_IDS)[number];

export interface StatusListSettings {
	taskTodoStatuses: StatusValue[];
	projectStatuses: StatusValue[];
	organizationStatuses: StatusValue[];
	documentStatuses: StatusValue[];
}

export function copyStatusList(list: readonly StatusValue[]): StatusValue[] {
	return list.map((item) => ({ value: item.value, type: item.type, cycles: item.cycles }));
}

/** Values of one type, in list order. */
export function statusValuesOfType(
	list: readonly StatusValue[],
	type: StatusFunctionalType,
): string[] {
	const values: string[] = [];
	for (const item of list) {
		if (item.type === type) values.push(item.value);
	}
	return values;
}

/**
 * Active project values stored by Apply to installed bases.
 * Null means that apply has not stored a list. An array is kept.
 * Empty, a double quote, a non-string, or a duplicate is dropped.
 */
export function normalizeAppliedProjectActiveStatuses(stored: unknown): string[] | null {
	if (stored == null) return null;
	if (!Array.isArray(stored)) return null;
	const out: string[] = [];
	const seen = new Set<string>();
	for (const item of stored) {
		if (typeof item !== 'string') continue;
		const value = item.trim();
		if (!value || value.includes('"') || seen.has(value)) continue;
		seen.add(value);
		out.push(value);
	}
	return out;
}

/**
 * A missing list loads `fallback`. An array is kept, with invalid entries dropped.
 * A value is trimmed. Empty, a double quote, an unknown type, a non-boolean cycle flag,
 * or a duplicate of an earlier value drops that entry. Order of the rest is kept.
 * A cancelled value is stored with the cycle flag off.
 */
export function normalizeStatusList(
	stored: unknown,
	fallback: readonly StatusValue[],
): StatusValue[] {
	if (!Array.isArray(stored)) return copyStatusList(fallback);
	const out: StatusValue[] = [];
	const seen = new Set<string>();
	for (const item of stored) {
		if (item === null || typeof item !== 'object') continue;
		const record = item as Record<string, unknown>;
		if (typeof record.value !== 'string' || typeof record.cycles !== 'boolean') continue;
		if (!isStatusFunctionalType(record.type)) continue;
		const value = record.value.trim();
		if (!value || value.includes('"') || seen.has(value)) continue;
		seen.add(value);
		out.push({ value, type: record.type, cycles: record.type === 'cancelled' ? false : record.cycles });
	}
	return out;
}

/** Fill the four lists from stored settings. A missing key loads that list's starting value. */
export function normalizeStatusSettings(stored: unknown): StatusListSettings {
	const record =
		stored !== null && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
	return {
		taskTodoStatuses: normalizeStatusList(record.taskTodoStatuses, DEFAULT_TASK_TODO_STATUSES),
		projectStatuses: normalizeStatusList(record.projectStatuses, DEFAULT_PROJECT_STATUSES),
		organizationStatuses: normalizeStatusList(
			record.organizationStatuses,
			DEFAULT_ORGANIZATION_STATUSES,
		),
		documentStatuses: normalizeStatusList(record.documentStatuses, DEFAULT_DOCUMENT_STATUSES),
	};
}

/** Error for one value against the other values in its list. Null when the value can be stored. */
export function statusValueError(value: string, others: readonly string[]): string | null {
	const text = value.trim();
	if (!text) return 'Status value is required.';
	if (text.includes('"')) return 'A status value cannot contain a double quote.';
	if (others.some((other) => other.trim() === text)) return `${text} is already in this list.`;
	return null;
}

/** Error for a list about to be stored. Null when every entry can be stored. */
export function statusListError(list: readonly StatusValue[]): string | null {
	const seen: string[] = [];
	for (const item of list) {
		const error = statusValueError(item.value, seen);
		if (error) return error;
		seen.push(item.value.trim());
	}
	return null;
}
