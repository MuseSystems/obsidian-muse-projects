export interface StatusBaseApplyNotice {
	root: string;
	written: number;
	unchanged: number;
	failed: number;
	bases: number;
	noRoot: boolean;
	noFolder: boolean;
	badPath: string | null;
}

/**
 * Notice for one apply.
 * A write leaves the stored seed hash alone, so the seeder treats the file as edited.
 */
export function statusBaseApplyNotice(args: StatusBaseApplyNotice): string | null {
	if (args.badPath) return `${args.badPath} Status comparisons were not written.`;
	if (args.noRoot) return 'Choose a templates folder before applying status comparisons.';
	if (args.noFolder) return `No bases folder in ${args.root}.`;
	if (args.bases === 0 && args.failed === 0) return `No base files in ${args.root}/bases.`;
	const parts: string[] = [];
	if (args.written > 0) {
		const files = args.written === 1 ? 'file' : 'files';
		parts.push(
			`Wrote status comparisons in ${args.written} base ${files} in ${args.root}. The seed hash is unchanged.`,
		);
	} else if (args.failed === 0) {
		parts.push('Installed bases already match these status lists.');
	}
	if (args.failed > 0) {
		const files = args.failed === 1 ? 'file' : 'files';
		parts.push(`Could not write ${args.failed} base ${files}.`);
	}
	return parts.join(' ');
}

const REPORT_SENTENCE = 'The active-projects report uses the active project statuses.';

/** Base notice, plus the report sentence when that comparison changed. */
export function statusApplyNotice(baseNotice: string | null, reportChanged: boolean): string | null {
	if (!reportChanged) return baseNotice;
	if (!baseNotice) return REPORT_SENTENCE;
	return `${baseNotice} ${REPORT_SENTENCE}`;
}
