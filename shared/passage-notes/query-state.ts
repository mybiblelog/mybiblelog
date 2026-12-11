import type { PassageNotesQuery } from './api.js';

const MANAGED_KEYS: ReadonlyArray<keyof PassageNotesQuery> = [
  'limit',
  'offset',
  'sortOn',
  'sortDirection',
  'filterTags',
  'filterTagMatching',
  'filterPassageStartVerseId',
  'filterPassageEndVerseId',
  'filterPassageMatching',
  'searchText',
];

/**
 * A copy of `query` with the known fields `update` sets applied. Any change
 * that doesn't name an offset goes back to the first page, since the old offset
 * points into a different result set.
 */
export function applyPassageNotesQueryUpdate(
  query: PassageNotesQuery,
  update: Partial<PassageNotesQuery>,
): PassageNotesQuery {
  const next: PassageNotesQuery = { ...query, filterTags: [...query.filterTags] };
  for (const key of MANAGED_KEYS) {
    const value = update[key];
    if (value !== undefined) {
      (next as Record<string, unknown>)[key] = Array.isArray(value) ? [...value] : value;
    }
  }
  if (Object.keys(update).length && update.offset === undefined) {
    next.offset = 0;
  }
  return next;
}
