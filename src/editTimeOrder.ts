/**
 * Stored positions for the Edit time list, last position first.
 * The row array stays in file order. Save walks that order.
 * A row appended for Add closed interval is the new last position, so it is drawn first.
 */
export function editTimeDisplayIndexes(count: number): number[] {
	const indexes: number[] = [];
	for (let index = count - 1; index >= 0; index -= 1) {
		indexes.push(index);
	}
	return indexes;
}
