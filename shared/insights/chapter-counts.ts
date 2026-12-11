import dayjs from 'dayjs';
import Bible from '../bible/index.js';
import type { BookCanonOptions, InsightsLogEntry } from './insights.js';

export type DateChapterCountsMap = Record<string, number>;

export type DailyChapterPoint = {
  /** YYYY-MM-DD */
  date: string;
  count: number;
};

export type WeeklyChapterPoint = {
  /** YYYY-MM-DD of the week's Sunday. */
  weekStart: string;
  /** YYYY-MM-DD of the week's Saturday (may be after the series end date). */
  weekEnd: string;
  count: number;
};

/**
 * Counts the chapters a single consolidated range covers from first verse to
 * last. Log entries never span books, so the range is clamped to its starting
 * book just in case.
 */
const countWholeChaptersInRange = (startVerseId: number, endVerseId: number): number => {
  const start = Bible.parseVerseId(startVerseId);
  let end = Bible.parseVerseId(endVerseId);
  if (end.book !== start.book) {
    end = Bible.parseVerseId(Bible.getLastBookVerseId(start.book));
  }
  const firstWhole = start.verse === 1 ? start.chapter : start.chapter + 1;
  const lastWhole = end.verse >= Bible.getChapterVerseCount(end.book, end.chapter) ? end.chapter : end.chapter - 1;
  return Math.max(0, lastWhole - firstWhole + 1);
};

/**
 * For each date with reading, the number of whole chapters read that day.
 *
 * A chapter counts for a date only when that date's entries, taken together,
 * cover every verse of it. Partial chapters, and chapters spread over several
 * days, never count. A chapter read again on another day counts again; read
 * twice on the same day, it counts once.
 *
 * Dates with no whole chapter are omitted.
 */
export const computeDateChapterCounts = (
  entries: ReadonlyArray<Readonly<InsightsLogEntry>>,
  startDate?: string,
  endDate?: string,
  { includeDeuterocanonical = false }: BookCanonOptions = {},
): DateChapterCountsMap => {
  const byDate = new Map<string, InsightsLogEntry[]>();
  for (const entry of Bible.filterRangesToCanon(entries, includeDeuterocanonical)) {
    if (startDate && entry.date < startDate) { continue; }
    if (endDate && entry.date > endDate) { continue; }
    const list = byDate.get(entry.date);
    if (list) { list.push(entry); }
    else { byDate.set(entry.date, [entry]); }
  }

  const counts: DateChapterCountsMap = {};
  for (const [date, dateEntries] of byDate) {
    // Consolidation merges adjacent ranges too, so a chapter can never be split
    // across two consolidated ranges: each range can be counted on its own.
    let total = 0;
    for (const range of Bible.consolidateRanges(dateEntries)) {
      total += countWholeChaptersInRange(range.startVerseId, range.endVerseId);
    }
    if (total > 0) { counts[date] = total; }
  }
  return counts;
};

/**
 * Whole chapters read on each of the `days` days ending on `endDate` (today by
 * default), oldest first. Days with no whole chapter have a count of 0.
 */
export const computeDailyChapterSeries = (
  entries: ReadonlyArray<Readonly<InsightsLogEntry>>,
  days: number,
  endDate?: string,
  options: BookCanonOptions = {},
): DailyChapterPoint[] => {
  const safeDays = Math.max(0, Math.floor(days));
  if (safeDays === 0) { return []; }

  const end = endDate ? dayjs(endDate) : dayjs();
  const start = end.subtract(safeDays - 1, 'day');
  const counts = computeDateChapterCounts(entries, start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'), options);

  const series: DailyChapterPoint[] = [];
  let cursor = start;
  for (let i = 0; i < safeDays; i++) {
    const date = cursor.format('YYYY-MM-DD');
    series.push({ date, count: counts[date] ?? 0 });
    cursor = cursor.add(1, 'day');
  }
  return series;
};

/**
 * Whole chapters read in each of the `weeks` Sunday–Saturday weeks ending with
 * the week that contains `endDate` (today by default), oldest first. A week's
 * count is the sum of its daily counts; the final week only counts days up to
 * `endDate`.
 */
export const computeWeeklyChapterSeries = (
  entries: ReadonlyArray<Readonly<InsightsLogEntry>>,
  weeks: number,
  endDate?: string,
  options: BookCanonOptions = {},
): WeeklyChapterPoint[] => {
  const safeWeeks = Math.max(0, Math.floor(weeks));
  if (safeWeeks === 0) { return []; }

  const end = endDate ? dayjs(endDate) : dayjs();
  const lastWeekStart = end.subtract(end.day(), 'day');
  const firstWeekStart = lastWeekStart.subtract(safeWeeks - 1, 'week');
  const counts = computeDateChapterCounts(entries, firstWeekStart.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'), options);

  const series: WeeklyChapterPoint[] = [];
  let weekStart = firstWeekStart;
  for (let i = 0; i < safeWeeks; i++) {
    let count = 0;
    let cursor = weekStart;
    for (let d = 0; d < 7; d++) {
      count += counts[cursor.format('YYYY-MM-DD')] ?? 0;
      cursor = cursor.add(1, 'day');
    }
    series.push({
      weekStart: weekStart.format('YYYY-MM-DD'),
      weekEnd: weekStart.add(6, 'day').format('YYYY-MM-DD'),
      count,
    });
    weekStart = weekStart.add(1, 'week');
  }
  return series;
};
