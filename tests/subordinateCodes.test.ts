import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	assignSubordinateSequence,
	formatSubordinateCode,
	normalizeSubordinateCodePrefixes,
	normalizeSubordinateSeqList,
} from '../src/subordinateCodes';

test('missing prefix settings use the shipped prefixes', () => {
	const prefixes = normalizeSubordinateCodePrefixes(undefined);
	assert.equal(prefixes.requirement, 'REQ');
	assert.equal(prefixes['test-case'], 'TC');
	assert.equal(prefixes.decision, 'DEC');
	assert.equal(new Set(Object.values(prefixes)).size, Object.values(prefixes).length);
});

test('an invalid prefix falls back and a duplicate keeps the earlier type', () => {
	const prefixes = normalizeSubordinateCodePrefixes({
		requirement: 'tc',
		'test-case': 'TC',
		question: 'no spaces',
	});
	assert.equal(prefixes.requirement, 'TC');
	assert.equal(prefixes['test-case'], 'TEST_CASE');
	assert.equal(prefixes.question, 'QST');
});

test('a missing sequence pair assigns 1 and stores 2', () => {
	const first = assignSubordinateSequence(undefined, 'requirement');
	assert.equal(first.assigned, 1);
	assert.deepEqual(first.list, [{ type: 'requirement', next: 2 }]);
	const second = assignSubordinateSequence(first.list, 'requirement');
	assert.equal(second.assigned, 2);
	assert.deepEqual(second.list, [{ type: 'requirement', next: 3 }]);
	const other = assignSubordinateSequence(second.list, 'decision');
	assert.equal(other.assigned, 1);
	assert.deepEqual(other.list, [
		{ type: 'requirement', next: 3 },
		{ type: 'decision', next: 2 },
	]);
});

test('a sequence list keeps the first valid pair for a type', () => {
	assert.deepEqual(
		normalizeSubordinateSeqList([
			{ type: 'requirement', next: 4 },
			{ type: 'requirement', next: 9 },
			{ type: 'question', next: 0 },
			{ type: '  ', next: 2 },
			null,
		]),
		[{ type: 'requirement', next: 4 }],
	);
});

test('a subordinate code pads the sequence to four digits', () => {
	assert.equal(formatSubordinateCode(' pca ', 'req', 1), 'PCA-REQ-0001');
	assert.equal(formatSubordinateCode('PCA', 'REQ', 42), 'PCA-REQ-0042');
});
