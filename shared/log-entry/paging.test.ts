import { describe, it, expect } from 'vitest';
import Bible from '../bible/index.js';
import { offsetForLogEntryPage, paginateLogEntriesByDay } from './paging.js';

type Entry = { id: number; date: string; startVerseId: number; endVerseId: number };

let nextId = 1;
const entry = (date: string, chapter = 1): Entry => ({
  id: nextId++,
  date,
  startVerseId: Bible.makeVerseId(1, chapter, 1),
  endVerseId: Bible.makeVerseId(1, chapter, 5),
});

const dates = (groups: Array<{ date: string }>) => groups.map(g => g.date);

describe('paginateLogEntriesByDay', () => {
  it('sorts newest first by default and oldest first when ascending', () => {
    const entries = [entry('2026-01-02'), entry('2026-01-03'), entry('2026-01-01')];
    expect(dates(paginateLogEntriesByDay(entries, {}).groups)).toEqual(['2026-01-03', '2026-01-02', '2026-01-01']);
    expect(dates(paginateLogEntriesByDay(entries, { sortDirection: 'ascending' }).groups))
      .toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
  });

  it('does not reorder the input array', () => {
    const entries = [entry('2026-01-01'), entry('2026-01-02')];
    const before = entries.slice();
    paginateLogEntriesByDay(entries, {});
    expect(entries).toEqual(before);
  });

  it('filters by date range and passage overlap', () => {
    const entries = [entry('2026-01-01', 1), entry('2026-01-02', 2), entry('2026-01-03', 1)];
    const result = paginateLogEntriesByDay(entries, {
      startDate: '2026-01-02',
      filterPassageStartVerseId: Bible.makeVerseId(1, 1, 3),
      filterPassageEndVerseId: Bible.makeVerseId(1, 1, 3),
    });
    expect(result.resultsSize).toBe(1);
    expect(result.pagedEntries[0]!.date).toBe('2026-01-03');
  });

  it('never splits a day across pages', () => {
    const entries = [
      entry('2026-01-03'), entry('2026-01-03'), entry('2026-01-03'),
      entry('2026-01-02'),
      entry('2026-01-01'), entry('2026-01-01'),
    ];
    const first = paginateLogEntriesByDay(entries, { limit: 2 });
    expect(first.totalPages).toBe(2);
    expect(first.pagedEntries).toHaveLength(3);
    expect([1, 2].map(n => offsetForLogEntryPage(first.pageStarts, n))).toEqual([0, 3]);
    const second = paginateLogEntriesByDay(entries, { limit: 2, offset: 3 });
    expect(second.pagedEntries.map(e => e.date)).toEqual(['2026-01-02', '2026-01-01', '2026-01-01']);
  });

  it('snaps an offset inside a page to that page start', () => {
    const entries = [entry('2026-01-03'), entry('2026-01-03'), entry('2026-01-02'), entry('2026-01-01')];
    const result = paginateLogEntriesByDay(entries, { limit: 1, offset: 1 });
    expect(result.page).toBe(1);
    expect(result.effectiveOffset).toBe(0);
  });

  it('handles no entries and clamps out-of-range pages', () => {
    const result = paginateLogEntriesByDay([], { offset: 50 });
    expect(result).toMatchObject({ resultsSize: 0, page: 1, totalPages: 1, effectiveOffset: 0, pagedEntries: [] });
    expect(offsetForLogEntryPage(result.pageStarts, 9)).toBe(0);
    expect(offsetForLogEntryPage(result.pageStarts, -1)).toBe(0);
  });
});
