import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	createTodoNumberAllocator,
	storedNextTodoId,
	todoNumberFromStored,
} from '../src/todoNumber';

test('only an integer of 1 or greater is taken from stored plugin data', () => {
	assert.equal(storedNextTodoId(null), null);
	assert.equal(storedNextTodoId(undefined), null);
	assert.equal(storedNextTodoId({}), null);
	assert.equal(storedNextTodoId({ nextTodoId: 148 }), 148);
	assert.equal(storedNextTodoId({ nextTodoId: 1 }), 1);
	assert.equal(storedNextTodoId({ nextTodoId: 0 }), null);
	assert.equal(storedNextTodoId({ nextTodoId: 1.5 }), null);
	assert.equal(storedNextTodoId({ nextTodoId: '148' }), null);
	assert.equal(todoNumberFromStored({ nextTodoId: 148 }, 140), 148);
	assert.equal(todoNumberFromStored({ nextTodoId: 50 }, 140), 50);
	assert.equal(todoNumberFromStored({ nextTodoId: 'nope' }, 140), 140);
	assert.equal(todoNumberFromStored(null, 140), 140);
});

test('two creates take the stored number, then the next, one at a time', async () => {
	let disk: unknown = { nextTodoId: 148, other: true };
	let memory = 140;
	let inRead = 0;
	let maxInRead = 0;
	let release = (): void => {};
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	const allocate = createTodoNumberAllocator({
		read: async () => {
			inRead += 1;
			maxInRead = Math.max(maxInRead, inRead);
			await gate;
			inRead -= 1;
			return disk;
		},
		memory: () => memory,
		commit: async (next) => {
			memory = next;
			disk = { nextTodoId: next, other: true };
		},
	});
	const first = allocate();
	const second = allocate();
	release();
	assert.deepEqual([await first, await second], [148, 149]);
	assert.equal(memory, 150);
	assert.equal(maxInRead, 1);
});

test('an unreadable plugin data file keeps the in-memory number', async () => {
	let memory = 140;
	const allocate = createTodoNumberAllocator({
		read: async () => {
			throw new Error('torn');
		},
		memory: () => memory,
		commit: async (next) => {
			memory = next;
		},
	});
	assert.equal(await allocate(), 140);
	assert.equal(memory, 141);
});
