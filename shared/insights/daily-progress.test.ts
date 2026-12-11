import { describe, it, expect } from 'vitest';
import Bible from '../bible/index.js';
import { getTodayProgress, percentOfGoal, withNewVerseCount, withNewVerseCounts } from './daily-progress.js';

const range = (start: number, end: number) => ({
  startVerseId: Bible.makeVerseId(1, 1, start),
  endVerseId: Bible.makeVerseId(1, 1, end),
});

describe('withNewVerseCount(s)', () => {
  it('counts only verses not covered by the prior ranges', () => {
    expect(withNewVerseCount([range(1, 10)], range(6, 15)).newVerseCount).toBe(5);
  });

  it('counts each passage independently against the same prior', () => {
    expect(withNewVerseCounts([range(1, 10)], [range(6, 15), range(11, 15)]).map(p => p.newVerseCount)).toEqual([5, 5]);
  });

  it('keeps the passage fields', () => {
    expect(withNewVerseCount([], { ...range(1, 2), id: 7 })).toMatchObject({ id: 7, newVerseCount: 2 });
  });
});

describe('percentOfGoal', () => {
  it('rounds to a whole percentage and is 0 without a goal', () => {
    expect(percentOfGoal(10, 30)).toBe(33);
    expect(percentOfGoal(10, 0)).toBe(0);
  });
});

describe('getTodayProgress', () => {
  it("measures today's entries against what was read before today", () => {
    const entries = [
      { date: '2026-01-01', ...range(1, 10) },
      { date: '2026-01-02', ...range(6, 15) },
      { date: '2026-01-02', ...range(14, 16) },
    ];
    const { logEntriesForToday, versesReadToday } = getTodayProgress(entries, '2026-01-02');
    expect(logEntriesForToday.map(e => e.newVerseCount)).toEqual([5, 3]);
    expect(versesReadToday).toBe(11);
  });
});
