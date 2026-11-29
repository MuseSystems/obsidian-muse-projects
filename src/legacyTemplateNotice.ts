import { TEMPLATE_SCAFFOLDS_DIR } from './constants';
import { normalizeVaultRelativePath } from './templateSeedPlan';

/**
 * Archetype folders that used to sit at the templates root.
 * Order is the notice order.
 */
export const LEGACY_TEMPLATE_ARCHETYPE_DIRS = [
	'organization',
	'project',
	'document',
	'task',
	'todo',
	'feature',
	'module',
	'requirement',
	'test-case',
	'question',
	'contract-term',
	'glossary-entry',
	'contact',
	'resource',
] as const;

export interface LegacyTemplateNotice {
	notice: string | null;
	shownRoots: readonly string[];
}

/** Roots already notified. Drops values that are not vault-relative folders. */
export function normalizeLegacyTemplateNoticeRoots(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	for (const item of value) {
		if (typeof item !== 'string') continue;
		const root = normalizeVaultRelativePath(item);
		if (root) seen.add(root);
	}
	return [...seen].sort();
}

/**
 * Notice when this templates root has `scaffolds/` and any old archetype folder.
 * Shown once per root. `childNames` are the root's immediate child folder names.
 */
export function legacyTemplateNotice(args: {
	root: string;
	childNames: readonly string[];
	shownRoots: readonly string[];
}): LegacyTemplateNotice {
	const shownRoots = normalizeLegacyTemplateNoticeRoots(args.shownRoots);
	const root = normalizeVaultRelativePath(args.root);
	if (!root || shownRoots.includes(root)) {
		return { notice: null, shownRoots };
	}
	const children = new Set(args.childNames);
	if (!children.has(TEMPLATE_SCAFFOLDS_DIR)) {
		return { notice: null, shownRoots };
	}
	const legacy = LEGACY_TEMPLATE_ARCHETYPE_DIRS.filter((name) => children.has(name));
	if (legacy.length === 0) {
		return { notice: null, shownRoots };
	}
	return {
		notice: `No longer read: ${legacy.join(', ')}. Create reads ${TEMPLATE_SCAFFOLDS_DIR}/.`,
		shownRoots: [...shownRoots, root].sort(),
	};
}
