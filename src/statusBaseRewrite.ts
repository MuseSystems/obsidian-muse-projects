import { statusValuesOfType, type StatusFunctionalType, type StatusValue } from './statusLists';

/**
 * Rewrite task and to-do status comparisons in one base file.
 * Project status comparisons stay. Grouping by the status text stays.
 * Applying the same list twice yields the same text.
 *
 * An empty type set is a tautology that keeps the property, so a later apply
 * can write the values again. `prop == "*" || prop != "*"` excludes nothing.
 * `prop == "*" && prop != "*"` matches nothing.
 */

const STATUS_TAIL = /(?:msprj_tsk_status|msprj_tdo_status|formula\.noteStatus)$/;
const QUOTED_LINE =
	/^(\s*)- ((?:formula\.noteStatus|msprj_tsk_status|msprj_tdo_status)) (==|!=) "([^"]*)"[ \t]*$/;
const EXCLUDE_SENTINEL_LINE =
	/^(\s*)- '((formula\.noteStatus|msprj_tsk_status|msprj_tdo_status) == "\*" \|\| \3 != "\*")'[ \t]*$/;
const INCLUDE_SENTINEL_LINE =
	/^(\s*)- '((formula\.noteStatus|msprj_tsk_status|msprj_tdo_status) == "\*" && \3 != "\*")'[ \t]*$/;

const FORMULA_KEY = /^  (isOpen|ownerTaskClosed|hasOpenOrRecentTodo|isDependencyBlocked):/;

type CompareKind = 'exclude' | 'include';

interface ComparisonGroup {
	start: number;
	end: number;
	indent: string;
	property: string;
	kind: CompareKind;
}

interface Atom {
	start: number;
	end: number;
	property: string;
	op: '==' | '!=';
}

interface Tautology {
	start: number;
	end: number;
	property: string;
	kind: CompareKind;
}

export function rewriteTaskTodoBase(content: string, list: readonly StatusValue[]): string {
	const trailing = content.endsWith('\n');
	const lines = content.split('\n');
	if (trailing && lines[lines.length - 1] === '') lines.pop();
	const rewritten = rewriteLines(lines, list);
	return rewritten.join('\n') + (trailing ? '\n' : '');
}

/** Values of `types`, type by type, and within a type in list order. */
function valuesOf(
	list: readonly StatusValue[],
	types: readonly StatusFunctionalType[],
): string[] {
	const values: string[] = [];
	for (const type of types) values.push(...statusValuesOfType(list, type));
	return values;
}

function exclusionText(property: string, values: readonly string[]): string {
	if (values.length === 0) return `${property} == "*" || ${property} != "*"`;
	return values.map((value) => `${property} != "${value}"`).join(' && ');
}

function inclusionText(property: string, values: readonly string[]): string {
	if (values.length === 0) return `${property} == "*" && ${property} != "*"`;
	return values.map((value) => `${property} == "${value}"`).join(' || ');
}

function rewriteLines(lines: string[], list: readonly StatusValue[]): string[] {
	const out: string[] = [];
	let view = '';
	let inFilters = false;
	for (let i = 0; i < lines.length; ) {
		const line = lines[i] ?? '';
		if (FORMULA_KEY.test(line)) {
			out.push(rewriteFormulaLine(line, list));
			i += 1;
			continue;
		}
		if (/^  - type:/.test(line)) {
			inFilters = false;
			view = '';
		}
		const name = /^    name: (.+?)\s*$/.exec(line);
		if (name && !inFilters) view = name[1] ?? '';
		if (/^    filters:\s*$/.test(line)) {
			inFilters = true;
			out.push(line);
			i += 1;
			continue;
		}
		if (inFilters && /^    \S/.test(line)) inFilters = false;

		if (inFilters) {
			const group = readComparisonGroup(lines, i);
			if (group) {
				const emitted = emitGroup(lines, group, view, list);
				if (!emitted) {
					for (let k = group.start; k < group.end; k += 1) out.push(lines[k] ?? '');
				} else {
					if (emitted.unwrapOr && out[out.length - 1] === emitted.orLine) out.pop();
					out.push(...emitted.lines);
				}
				i = group.end;
				continue;
			}
		}
		out.push(line);
		i += 1;
	}
	return out;
}

function rewriteFormulaLine(line: string, list: readonly StatusValue[]): string {
	const key = FORMULA_KEY.exec(line)?.[1];
	if (key === 'ownerTaskClosed') return rewriteInclusionLine(line, list);
	return rewriteExclusionLine(line, list);
}

function rewriteExclusionLine(line: string, list: readonly StatusValue[]): string {
	const values = valuesOf(list, ['completed', 'cancelled']);
	const restored = replaceTautologies(line, 'exclude', values);
	return replaceQuotedChains(restored, '!=', values, 'exclude');
}

function rewriteInclusionLine(line: string, list: readonly StatusValue[]): string {
	const values = valuesOf(list, ['completed', 'cancelled']);
	const restored = replaceTautologies(line, 'include', values);
	return replaceQuotedChains(restored, '==', values, 'include');
}

function replaceTautologies(line: string, kind: CompareKind, values: readonly string[]): string {
	const spans = findTautologies(line).filter((span) => span.kind === kind);
	let next = line;
	for (const span of [...spans].reverse()) {
		const text =
			kind === 'exclude' ? exclusionText(span.property, values) : inclusionText(span.property, values);
		next = next.slice(0, span.start) + text + next.slice(span.end);
	}
	return next;
}

function replaceQuotedChains(
	line: string,
	op: '==' | '!=',
	values: readonly string[],
	kind: CompareKind,
): string {
	const covered = findTautologies(line);
	const atoms = statusAtoms(line).filter(
		(atom) => atom.op === op && !covered.some((span) => atom.start >= span.start && atom.end <= span.end),
	);
	const groups = groupAtoms(line, atoms, op);
	let next = line;
	for (const group of [...groups].reverse()) {
		const text =
			kind === 'exclude' ? exclusionText(group.property, values) : inclusionText(group.property, values);
		next = next.slice(0, group.start) + text + next.slice(group.end);
	}
	return next;
}

function findTautologies(line: string): Tautology[] {
	const found: Tautology[] = [];
	const kinds: { join: string; kind: CompareKind }[] = [
		{ join: ' || ', kind: 'exclude' },
		{ join: ' && ', kind: 'include' },
	];
	for (const item of kinds) {
		const needle = ` == "*"${item.join}`;
		let from = 0;
		while (from < line.length) {
			const at = line.indexOf(needle, from);
			if (at < 0) break;
			const property = propertyEndingAt(line, at);
			const right = property ? `${property} != "*"` : '';
			const rightAt = at + needle.length;
			if (!property || !line.startsWith(right, rightAt)) {
				from = at + 1;
				continue;
			}
			const start = at - property.length;
			const end = rightAt + right.length;
			found.push({ start, end, property, kind: item.kind });
			from = end;
		}
	}
	return found;
}

function statusAtoms(line: string): Atom[] {
	const re = /(msprj_tsk_status|msprj_tdo_status|formula\.noteStatus) (==|!=) "([^"]*)"/g;
	const atoms: Atom[] = [];
	for (const match of line.matchAll(re)) {
		const tail = match[1] ?? '';
		const op = match[2] === '==' ? '==' : '!=';
		const tailAt = match.index ?? 0;
		const start = expressionStart(line, tailAt);
		atoms.push({
			start,
			end: tailAt + (match[0]?.length ?? 0),
			property: line.slice(start, tailAt + tail.length),
			op,
		});
	}
	return atoms;
}

function groupAtoms(
	line: string,
	atoms: readonly Atom[],
	op: '==' | '!=',
): { start: number; end: number; property: string }[] {
	const sep = op === '!=' ? ' && ' : ' || ';
	const groups: { start: number; end: number; property: string }[] = [];
	let index = 0;
	while (index < atoms.length) {
		const first = atoms[index];
		if (!first || first.op !== op) {
			index += 1;
			continue;
		}
		let end = first.end;
		let nextIndex = index + 1;
		while (nextIndex < atoms.length) {
			const next = atoms[nextIndex];
			if (!next || next.op !== op || next.property !== first.property) break;
			if (line.slice(end, next.start) !== sep) break;
			end = next.end;
			nextIndex += 1;
		}
		groups.push({ start: first.start, end, property: first.property });
		index = nextIndex;
	}
	return groups;
}

function propertyEndingAt(line: string, end: number): string | null {
	const start = expressionStart(line, end);
	if (start === end) return null;
	const property = line.slice(start, end);
	if (!STATUS_TAIL.test(property)) return null;
	return property;
}

function expressionStart(line: string, end: number): number {
	let start = end;
	while (start > 0) {
		const ch = line[start - 1];
		if (ch === ')') {
			let depth = 1;
			start -= 1;
			while (depth > 0 && start > 0) {
				start -= 1;
				const cur = line[start];
				if (cur === ')') depth += 1;
				else if (cur === '(') depth -= 1;
			}
			continue;
		}
		if (ch !== undefined && /[A-Za-z0-9_.]/.test(ch)) {
			start -= 1;
			continue;
		}
		break;
	}
	return start;
}

function readComparisonGroup(lines: readonly string[], start: number): ComparisonGroup | null {
	const line = lines[start] ?? '';
	const quoted = QUOTED_LINE.exec(line);
	if (quoted) {
		const indent = quoted[1] ?? '';
		const property = quoted[2] ?? '';
		const op = quoted[3] === '==' ? '==' : '!=';
		let end = start + 1;
		while (end < lines.length) {
			const next = QUOTED_LINE.exec(lines[end] ?? '');
			if (!next) break;
			if ((next[1] ?? '') !== indent || (next[2] ?? '') !== property || (next[3] ?? '') !== op) break;
			end += 1;
		}
		return {
			start,
			end,
			indent,
			property,
			kind: op === '!=' ? 'exclude' : 'include',
		};
	}
	const exclude = EXCLUDE_SENTINEL_LINE.exec(line);
	if (exclude) {
		return {
			start,
			end: start + 1,
			indent: exclude[1] ?? '',
			property: exclude[3] ?? '',
			kind: 'exclude',
		};
	}
	const include = INCLUDE_SENTINEL_LINE.exec(line);
	if (include) {
		return {
			start,
			end: start + 1,
			indent: include[1] ?? '',
			property: include[3] ?? '',
			kind: 'include',
		};
	}
	return null;
}

function emitGroup(
	lines: readonly string[],
	group: ComparisonGroup,
	view: string,
	list: readonly StatusValue[],
): { lines: string[]; unwrapOr: boolean; orLine: string } | null {
	if (group.kind === 'exclude') {
		const types: StatusFunctionalType[] =
			view === 'Not blocked'
				? ['completed', 'cancelled', 'waiting']
				: ['completed', 'cancelled'];
		return {
			lines: emitExclude(group.indent, group.property, valuesOf(list, types)),
			unwrapOr: false,
			orLine: '',
		};
	}
	const types = includeTypes(view, lines, group.end, group.indent.length);
	if (!types) return null;
	const values = valuesOf(list, types);
	const prev = previousContent(lines, group.start);
	const orWidth = prev ? orIndent(prev.line) : null;
	const parentOr = orWidth !== null && orWidth + 4 === group.indent.length;
	const emitted = emitInclude(group.indent, group.property, values, parentOr);
	const unwrap =
		emitted.length === 1 &&
		parentOr &&
		prev !== null &&
		orWidth !== null &&
		orHasOnlyThisGroup(lines, orWidth, group.end);
	if (!unwrap || orWidth === null || !prev) return { lines: emitted, unwrapOr: false, orLine: '' };
	return {
		lines: emitInclude(' '.repeat(orWidth), group.property, values, true),
		unwrapOr: true,
		orLine: prev.line,
	};
}

function includeTypes(
	view: string,
	lines: readonly string[],
	groupEnd: number,
	width: number,
): StatusFunctionalType[] | null {
	if (view === 'Completed Today') return ['completed', 'cancelled'];
	if (view === 'Backlog') return ['inactive'];
	if (view === 'Blocked') return ['waiting'];
	if (view === 'Time') return ['active'];
	if (view !== 'Active') return null;
	for (let j = groupEnd; j < lines.length; j += 1) {
		const line = lines[j] ?? '';
		if (!line.trim()) continue;
		const lineWidth = line.match(/^\s*/)?.[0].length ?? 0;
		if (lineWidth === width && /^- and:\s*$/.test(line.trim())) return ['active'];
		return ['inactive'];
	}
	return ['inactive'];
}

function emitExclude(indent: string, property: string, values: readonly string[]): string[] {
	if (values.length === 0) {
		return [`${indent}- '${property} == "*" || ${property} != "*"'`];
	}
	return values.map((value) => `${indent}- ${property} != "${value}"`);
}

function emitInclude(
	indent: string,
	property: string,
	values: readonly string[],
	parentOr: boolean,
): string[] {
	if (values.length === 0) {
		return [`${indent}- '${property} == "*" && ${property} != "*"'`];
	}
	if (values.length === 1 || parentOr) {
		return values.map((value) => `${indent}- ${property} == "${value}"`);
	}
	const child = `${indent}    `;
	return [`${indent}- or:`, ...values.map((value) => `${child}- ${property} == "${value}"`)];
}

function previousContent(
	lines: readonly string[],
	index: number,
): { line: string; index: number } | null {
	for (let i = index - 1; i >= 0; i -= 1) {
		const line = lines[i] ?? '';
		if (line.trim()) return { line, index: i };
	}
	return null;
}

function orIndent(line: string): number | null {
	const match = /^(\s*)- or:\s*$/.exec(line);
	if (!match) return null;
	return match[1]?.length ?? 0;
}

function orHasOnlyThisGroup(lines: readonly string[], orWidth: number, groupEnd: number): boolean {
	for (let j = groupEnd; j < lines.length; j += 1) {
		const line = lines[j] ?? '';
		if (!line.trim()) continue;
		const lineWidth = line.match(/^\s*/)?.[0].length ?? 0;
		return lineWidth <= orWidth;
	}
	return true;
}

/**
 * Rewrite `msprj_prj_status` equality comparisons to the values of type `active`.
 * One value stays one equality. Several values become an `or` list, in list order.
 * No value of that type becomes a comparison that matches nothing.
 * Applying the same list twice yields the same text.
 * Grouping by the status text stays. The apply caller passes `active-projects.base`.
 */

const PROJECT_STATUS = 'msprj_prj_status';
const PROJECT_EQ = /^(\s*)- msprj_prj_status == "([^"]*)"[ \t]*$/;
const PROJECT_SENTINEL =
	/^(\s*)- 'msprj_prj_status == "\*" && msprj_prj_status != "\*"'[ \t]*$/;

export function rewriteActiveProjectsBase(content: string, list: readonly StatusValue[]): string {
	const values = statusValuesOfType(list, 'active');
	const trailing = content.endsWith('\n');
	const lines = content.split('\n');
	if (trailing && lines[lines.length - 1] === '') lines.pop();
	const out: string[] = [];
	for (let i = 0; i < lines.length; ) {
		const block = readProjectStatusOr(lines, i);
		if (block) {
			out.push(...emitProjectActive(block.indent, values));
			i = block.end;
			continue;
		}
		const group = readProjectStatusGroup(lines, i);
		if (group) {
			const previous = previousContent(lines, i);
			const parent = previous ? orIndent(previous.line) : null;
			const underOr = parent !== null && parent + 4 === group.indent.length;
			out.push(
				...(underOr
					? emitProjectActiveUnderOr(group.indent, values)
					: emitProjectActive(group.indent, values)),
			);
			i = group.end;
			continue;
		}
		out.push(lines[i] ?? '');
		i += 1;
	}
	return out.join('\n') + (trailing ? '\n' : '');
}

function readProjectStatusOr(
	lines: readonly string[],
	start: number,
): { indent: string; end: number } | null {
	const match = /^(\s*)- or:[ \t]*$/.exec(lines[start] ?? '');
	if (!match) return null;
	const indent = match[1] ?? '';
	let end = start + 1;
	let found = false;
	for (; end < lines.length; end += 1) {
		const line = lines[end] ?? '';
		const width = line.match(/^\s*/)?.[0].length ?? 0;
		if (!line.trim() || width <= indent.length) break;
		if (!PROJECT_EQ.test(line) && !PROJECT_SENTINEL.test(line)) return null;
		found = true;
	}
	if (!found) return null;
	return { indent, end };
}

function readProjectStatusGroup(
	lines: readonly string[],
	start: number,
): { indent: string; end: number } | null {
	const line = lines[start] ?? '';
	const sentinel = PROJECT_SENTINEL.exec(line);
	if (sentinel) return { indent: sentinel[1] ?? '', end: start + 1 };
	const quoted = PROJECT_EQ.exec(line);
	if (!quoted) return null;
	const indent = quoted[1] ?? '';
	let end = start + 1;
	while (end < lines.length) {
		const next = PROJECT_EQ.exec(lines[end] ?? '');
		if (!next || (next[1] ?? '') !== indent) break;
		end += 1;
	}
	return { indent, end };
}

function emitProjectActive(indent: string, values: readonly string[]): string[] {
	if (values.length === 0) return [projectSentinel(indent)];
	const only = values[0];
	if (values.length === 1 && only !== undefined) return [projectEquality(indent, only)];
	const child = `${indent}    `;
	return [`${indent}- or:`, ...values.map((value) => projectEquality(child, value))];
}

function emitProjectActiveUnderOr(indent: string, values: readonly string[]): string[] {
	if (values.length === 0) return [projectSentinel(indent)];
	return values.map((value) => projectEquality(indent, value));
}

function projectEquality(indent: string, value: string): string {
	return `${indent}- ${PROJECT_STATUS} == "${value}"`;
}

function projectSentinel(indent: string): string {
	return `${indent}- '${PROJECT_STATUS} == "*" && ${PROJECT_STATUS} != "*"'`;
}
