import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editTimeDisplayIndexes } from '../src/editTimeOrder';

test('edit time draws the last stored interval first', () => {
	assert.deepEqual(editTimeDisplayIndexes(0), []);
	assert.deepEqual(editTimeDisplayIndexes(1), [0]);
	assert.deepEqual(editTimeDisplayIndexes(4), [3, 2, 1, 0]);
});
