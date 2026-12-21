/**
 * Entries inside the reading tracker's window: on or after `lookBackDate`.
 * An empty look-back date means the tracker was never reset, so every entry
 * counts.
 */
export function selectCurrentLogEntries<E extends { date: string }>(
  entries: readonly E[],
  lookBackDate: string | null | undefined,
): E[] {
  if (!lookBackDate) { return entries.slice(); }
  return entries.filter(entry => entry.date >= lookBackDate);
}

export function hasLogEntriesOn(entries: readonly { date: string }[], date: string): boolean {
  return entries.some(entry => entry.date === date);
}

/**
 * A new list with `item` merged over the element that has its `id`, or
 * appended when none does. Never mutates `list` or its elements, so it is safe
 * for stores that re-render on reference changes.
 */
export function upsertById<T extends { id: unknown }>(list: readonly T[], item: T): T[] {
  const index = list.findIndex(existing => existing.id === item.id);
  if (index === -1) { return [...list, item]; }
  const next = list.slice();
  next[index] = { ...list[index]!, ...item };
  return next;
}
