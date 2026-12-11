export type PassageRangeFilterFields = {
  filterPassageStartVerseId?: number | null;
  filterPassageEndVerseId?: number | null;
};

export type PassageFilterRange = { startVerseId: number; endVerseId: number };

/** The query's flat passage-filter fields as a range, or `null` when either end is unset. */
export function passageRangeFromFilter(fields: PassageRangeFilterFields): PassageFilterRange | null {
  const startVerseId = Number(fields.filterPassageStartVerseId || 0);
  const endVerseId = Number(fields.filterPassageEndVerseId || 0);
  if (!startVerseId || !endVerseId) { return null; }
  return { startVerseId, endVerseId };
}

/** Flat passage-filter fields for a range; `null` clears the filter (both fields 0). */
export function filterFieldsFromPassageRange(range: PassageFilterRange | null): {
  filterPassageStartVerseId: number;
  filterPassageEndVerseId: number;
} {
  if (!range) {
    return { filterPassageStartVerseId: 0, filterPassageEndVerseId: 0 };
  }
  return {
    filterPassageStartVerseId: Number(range.startVerseId),
    filterPassageEndVerseId: Number(range.endVerseId),
  };
}
