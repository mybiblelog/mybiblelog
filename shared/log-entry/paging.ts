import Bible from '../bible/index.js';
import type { LogEntriesQuery } from './route-query.js';

export type PageableLogEntry = {
  id: number | string;
  date: string;
  startVerseId: number;
  endVerseId: number;
};

export type LogEntryDayGroup<E> = { date: string; entries: E[] };

export type LogEntriesPage<E> = {
  /** Number of entries that match the query's filters, across all pages. */
  resultsSize: number;
  limit: number;
  /** 1-based. */
  page: number;
  totalPages: number;
  /** The requested offset snapped back to the start of the page containing it. */
  effectiveOffset: number;
  /** The offset each page starts at, in order (always at least `[0]`). */
  pageStarts: number[];
  pagedEntries: E[];
  groups: LogEntryDayGroup<E>[];
};

function stableCompare(a: string | number, b: string | number): number {
  if (a === b) { return 0; }
  return a < b ? -1 : 1;
}

/** Applies the query's date and passage filters, then sorts by date (in the query's direction) with stable tie-breaks. */
export function filterAndSortLogEntries<E extends PageableLogEntry>(entries: readonly E[], q: Partial<LogEntriesQuery>): E[] {
  const startDate = `${q.startDate || ''}`.trim();
  const endDate = `${q.endDate || ''}`.trim();
  const filterRange = q.filterPassageStartVerseId && q.filterPassageEndVerseId
    ? { startVerseId: Number(q.filterPassageStartVerseId), endVerseId: Number(q.filterPassageEndVerseId) }
    : null;

  const filtered = entries.filter((entry) => {
    if (startDate && entry.date < startDate) { return false; }
    if (endDate && entry.date > endDate) { return false; }
    if (filterRange && !Bible.checkRangeOverlap(entry, filterRange)) { return false; }
    return true;
  });

  const direction = q.sortDirection === 'ascending' ? 1 : -1;
  return filtered.sort((a, b) =>
    stableCompare(a.date, b.date) * direction
    || stableCompare(Number(a.startVerseId), Number(b.startVerseId))
    || stableCompare(Number(a.endVerseId), Number(b.endVerseId))
    || stableCompare(`${a.id}`, `${b.id}`),
  );
}

/**
 * Page boundaries never split a day: each page holds at least `limit` entries
 * (or the remainder), extended to the end of its last day.
 */
export function logEntryPageStarts(entries: readonly PageableLogEntry[], limit: number): number[] {
  const starts = [0];
  let count = 0;
  for (let i = 1; i < entries.length; i++) {
    count += 1;
    if (count >= limit && entries[i]!.date !== entries[i - 1]!.date) {
      starts.push(i);
      count = 0;
    }
  }
  return starts;
}

/** Groups consecutive entries that share a date. */
export function groupLogEntriesByDate<E extends PageableLogEntry>(entries: readonly E[]): LogEntryDayGroup<E>[] {
  const groups: LogEntryDayGroup<E>[] = [];
  for (const entry of entries) {
    const last = groups[groups.length - 1];
    if (last && last.date === entry.date) {
      last.entries.push(entry);
    }
    else {
      groups.push({ date: entry.date, entries: [entry] });
    }
  }
  return groups;
}

/** The offset that page `pageNumber` (1-based, clamped to the valid range) starts at. */
export function offsetForLogEntryPage(pageStarts: readonly number[], pageNumber: number): number {
  const clamped = Math.min(Math.max(Number(pageNumber || 1), 1), pageStarts.length);
  return pageStarts[clamped - 1] ?? 0;
}

/**
 * Filters, sorts, and day-aligned-paginates log entries for the log page.
 * `query.offset` may point anywhere; it snaps to the start of the page that
 * contains it (`effectiveOffset`).
 */
export function paginateLogEntriesByDay<E extends PageableLogEntry>(
  entries: readonly E[],
  query: Partial<LogEntriesQuery>,
): LogEntriesPage<E> {
  const sorted = filterAndSortLogEntries(entries, query);
  const limit = Math.max(1, Number(query.limit || 10));
  const pageStarts = logEntryPageStarts(sorted, limit);

  const requested = Math.max(0, Number(query.offset || 0));
  let pageIndex = 0;
  while (pageIndex + 1 < pageStarts.length && pageStarts[pageIndex + 1]! <= requested) { pageIndex += 1; }

  const effectiveOffset = pageStarts[pageIndex]!;
  const end = pageStarts[pageIndex + 1] ?? sorted.length;
  const pagedEntries = sorted.slice(effectiveOffset, end);

  return {
    resultsSize: sorted.length,
    limit,
    page: pageIndex + 1,
    totalPages: pageStarts.length,
    effectiveOffset,
    pageStarts,
    pagedEntries,
    groups: groupLogEntriesByDate(pagedEntries),
  };
}
