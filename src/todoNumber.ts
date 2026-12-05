/**
 * `nextTodoId` as stored in plugin data.
 * An integer of 1 or greater is usable. Anything else, including a missing file, is null
 * so the caller keeps the number already in memory. This does not apply the load-time
 * fallback that turns an absent value into 1.
 */
export function storedNextTodoId(stored: unknown): number | null {
	if (stored === null || typeof stored !== 'object') {
		return null;
	}
	const value = (stored as Record<string, unknown>).nextTodoId;
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : null;
}

/** Disk value when it is usable. Otherwise the number already in memory. */
export function todoNumberFromStored(stored: unknown, memory: number): number {
	return storedNextTodoId(stored) ?? memory;
}

export interface TodoNumberStore {
	/** Raw plugin data. A throw is treated as an unreadable file. */
	read: () => Promise<unknown>;
	memory: () => number;
	/** Persist `next`, the number the following create will take. */
	commit: (next: number) => Promise<void>;
}

/**
 * One allocator per plugin load.
 * The read, the choice, and the increment run as one turn, so two creates cannot take the same number.
 */
export function createTodoNumberAllocator(store: TodoNumberStore): () => Promise<number> {
	let chain: Promise<void> = Promise.resolve();
	return () => {
		const run = chain.then(async () => {
			let stored: unknown = null;
			try {
				stored = await store.read();
			} catch {
				stored = null;
			}
			const number = todoNumberFromStored(stored, store.memory());
			await store.commit(number + 1);
			return number;
		});
		chain = run.then(
			() => undefined,
			() => undefined,
		);
		return run;
	};
}
