import { expect, test } from 'vitest';
import Bible from '../bible/index.js';
import {
  computeDailyChapterSeries,
  computeDateChapterCounts,
  computeWeeklyChapterSeries,
} from './chapter-counts.js';

const entry = (date: string, start: number, end: number) => ({
  date,
  startVerseId: start,
  endVerseId: end,
});

const v = Bible.makeVerseId;
const GEN = 1;
const PSA = 19;
const TOBIT = 67;

// Genesis 1 has 31 verses, Genesis 2 has 25, Genesis 3 has 24.

test('counts a whole chapter', () => {
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 31))])).toEqual({ '2024-01-01': 1 });
});

test('does not count a partial chapter', () => {
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 30))])).toEqual({});
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 2), v(GEN, 1, 31))])).toEqual({});
});

test('counts a chapter split across two entries on the same day', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 15)),
    entry('2024-01-01', v(GEN, 1, 16), v(GEN, 1, 31)),
  ];
  expect(computeDateChapterCounts(entries)).toEqual({ '2024-01-01': 1 });
});

test('does not count a chapter split across two days', () => {
  const entries = [
    entry('2024-01-01', v(PSA, 119, 1), v(PSA, 119, 88)),
    entry('2024-01-02', v(PSA, 119, 89), v(PSA, 119, 176)),
  ];
  expect(computeDateChapterCounts(entries)).toEqual({});
});

test('counts every chapter in a multi-chapter range', () => {
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 1), v(GEN, 3, 24))])).toEqual({ '2024-01-01': 3 });
});

test('counts only the whole chapters of a range that starts or ends mid-chapter', () => {
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 1), v(GEN, 3, 10))])).toEqual({ '2024-01-01': 2 });
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 5), v(GEN, 3, 24))])).toEqual({ '2024-01-01': 2 });
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 5), v(GEN, 3, 10))])).toEqual({ '2024-01-01': 1 });
  expect(computeDateChapterCounts([entry('2024-01-01', v(GEN, 1, 5), v(GEN, 2, 10))])).toEqual({});
});

test('does not double count overlapping entries on the same day', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 2, 25)),
    entry('2024-01-01', v(GEN, 2, 1), v(GEN, 2, 25)),
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 31)),
  ];
  expect(computeDateChapterCounts(entries)).toEqual({ '2024-01-01': 2 });
});

test('counts a chapter again when it is re-read on another day', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 31)),
    entry('2024-01-05', v(GEN, 1, 1), v(GEN, 1, 31)),
  ];
  expect(computeDateChapterCounts(entries)).toEqual({ '2024-01-01': 1, '2024-01-05': 1 });
});

test('adds up chapters from different books on the same day', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 31)),
    entry('2024-01-01', v(PSA, 23, 1), v(PSA, 23, 6)),
  ];
  expect(computeDateChapterCounts(entries)).toEqual({ '2024-01-01': 2 });
});

test('restricts to the date range', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 1, 31)),
    entry('2024-01-02', v(GEN, 2, 1), v(GEN, 2, 25)),
    entry('2024-01-03', v(GEN, 3, 1), v(GEN, 3, 24)),
  ];
  expect(computeDateChapterCounts(entries, '2024-01-02', '2024-01-02')).toEqual({ '2024-01-02': 1 });
});

test('follows the deuterocanonical setting', () => {
  const tobit1 = entry('2024-01-01', v(TOBIT, 1, 1), v(TOBIT, 1, Bible.getChapterVerseCount(TOBIT, 1)));
  expect(computeDateChapterCounts([tobit1])).toEqual({});
  expect(computeDateChapterCounts([tobit1], undefined, undefined, { includeDeuterocanonical: true })).toEqual({ '2024-01-01': 1 });
});

test('computeDailyChapterSeries fills days with no reading with zero', () => {
  const entries = [
    entry('2024-01-01', v(GEN, 1, 1), v(GEN, 2, 25)),
    entry('2024-01-03', v(GEN, 3, 1), v(GEN, 3, 24)),
    entry('2023-12-31', v(GEN, 4, 1), v(GEN, 4, 26)), // outside the window
  ];
  expect(computeDailyChapterSeries(entries, 3, '2024-01-03')).toEqual([
    { date: '2024-01-01', count: 2 },
    { date: '2024-01-02', count: 0 },
    { date: '2024-01-03', count: 1 },
  ]);
  expect(computeDailyChapterSeries(entries, 0, '2024-01-03')).toEqual([]);
});

test('computeWeeklyChapterSeries sums Sunday–Saturday weeks', () => {
  // 2024-01-07 is a Sunday; 2024-01-10 is a Wednesday.
  const entries = [
    entry('2024-01-06', v(GEN, 1, 1), v(GEN, 1, 31)), // Sat, previous week
    entry('2024-01-07', v(GEN, 2, 1), v(GEN, 2, 25)), // Sun
    entry('2024-01-09', v(GEN, 3, 1), v(GEN, 4, 26)), // Tue, 2 chapters
    entry('2024-01-11', v(GEN, 5, 1), v(GEN, 5, 32)), // Thu, after endDate
  ];
  expect(computeWeeklyChapterSeries(entries, 2, '2024-01-10')).toEqual([
    { weekStart: '2023-12-31', weekEnd: '2024-01-06', count: 1 },
    { weekStart: '2024-01-07', weekEnd: '2024-01-13', count: 3 },
  ]);
  expect(computeWeeklyChapterSeries(entries, 0, '2024-01-10')).toEqual([]);
});
