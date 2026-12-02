import {
	MSPRJ_SUBORDINATE_ARCHETYPES,
	MSPRJ_SUBORDINATE_ID_PAD,
	type SubordinateArchetypeId,
} from './constants';
import { identifierCodeError, normalizeProjectCode } from './slug';

/** Shipped prefix for each subordinate type. Settings replace these. */
export const DEFAULT_SUBORDINATE_CODE_PREFIXES: Record<SubordinateArchetypeId, string> = {
	feature: 'FEAT',
	module: 'MOD',
	requirement: 'REQ',
	'test-case': 'TC',
	question: 'QST',
	'contract-term': 'TERM',
	'glossary-entry': 'GLOSS',
	decision: 'DEC',
};

export type SubordinateCodePrefixes = Record<SubordinateArchetypeId, string>;

export interface SubordinateSeqPair {
	type: string;
	next: number;
}

/**
 * One prefix per subordinate type.
 * Invalid values become the shipped prefix. A duplicate keeps the earlier type
 * and moves the later type back to its shipped prefix when that prefix is free.
 * A shipped prefix that is also taken gains `_2`, `_3`, and so on.
 */
export function normalizeSubordinateCodePrefixes(stored: unknown): SubordinateCodePrefixes {
	const record =
		stored !== null && typeof stored === 'object' && !Array.isArray(stored)
			? (stored as Record<string, unknown>)
			: {};
	const used = new Set<string>();
	const out = {} as SubordinateCodePrefixes;
	for (const id of MSPRJ_SUBORDINATE_ARCHETYPES) {
		const raw = record[id];
		const candidate = typeof raw === 'string' ? normalizeProjectCode(raw) : '';
		let prefix =
			candidate && identifierCodeError(candidate) === null
				? candidate
				: DEFAULT_SUBORDINATE_CODE_PREFIXES[id];
		if (used.has(prefix)) {
			prefix = DEFAULT_SUBORDINATE_CODE_PREFIXES[id];
		}
		if (used.has(prefix)) {
			const base = id.toUpperCase().replace(/-/g, '_');
			prefix = base;
			let n = 2;
			while (used.has(prefix)) {
				prefix = `${base}_${n}`;
				n += 1;
			}
		}
		used.add(prefix);
		out[id] = prefix;
	}
	return out;
}

/**
 * Pairs already stored on a document.
 * The first valid pair for a type wins. A pair needs an integer `next` of 1 or greater.
 */
export function normalizeSubordinateSeqList(value: unknown): SubordinateSeqPair[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	const out: SubordinateSeqPair[] = [];
	for (const item of value) {
		if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
		const record = item as Record<string, unknown>;
		const type = typeof record.type === 'string' ? record.type.trim() : '';
		if (!type || seen.has(type)) continue;
		const next = record.next;
		if (typeof next !== 'number' || !Number.isInteger(next) || next < 1) continue;
		seen.add(type);
		out.push({ type, next });
	}
	return out;
}

/**
 * Take the next sequence for `type` and advance that pair.
 * A missing pair assigns 1 and stores 2.
 */
export function assignSubordinateSequence(
	value: unknown,
	type: string,
): { assigned: number; list: SubordinateSeqPair[] } {
	const list = normalizeSubordinateSeqList(value);
	const index = list.findIndex((pair) => pair.type === type);
	if (index < 0) {
		list.push({ type, next: 2 });
		return { assigned: 1, list };
	}
	const assigned = list[index]!.next;
	list[index] = { type, next: assigned + 1 };
	return { assigned, list };
}

/** `<document code>-<prefix>-<sequence>`. Sequence pads to four digits. */
export function formatSubordinateCode(
	docCode: string,
	prefix: string,
	sequence: number,
	pad = MSPRJ_SUBORDINATE_ID_PAD,
): string {
	return `${normalizeProjectCode(docCode)}-${normalizeProjectCode(prefix)}-${String(sequence).padStart(pad, '0')}`;
}
