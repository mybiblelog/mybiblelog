import { describe, expect, test } from 'vitest';
import Bible from '../bible/index.ts';
import { READING_PLANS, getReadingPlan } from './catalog/index.ts';
import {
  computePlanProgress,
  evaluatePlanCompletions,
  getPlanChapterCount,
  getPlanDayVerseCount,
  getPlanEndDate,
  getPlanTotalVerses,
  isPlanVisibleToday,
} from './progress.ts';
import type { ReadingPlanDefinition, ReadingPlanEnrollment } from './types.ts';

const v = Bible.makeVerseId;
const chapter = (book: number, ch: number) => ({
  startVerseId: v(book, ch, 1),
  endVerseId: Bible.getLastBookChapterVerseId(book, ch),
});
const read = (date: string, book: number, c1: number, c2 = c1) => ({
  date,
  startVerseId: v(book, c1, 1),
  endVerseId: Bible.getLastBookChapterVerseId(book, c2),
});

const plan = getReadingPlan('sermon-on-the-mount-3')!; // Matthew 5, 6, 7
const enrollment: ReadingPlanEnrollment = { id: 'e1', planId: plan.id, startDate: '2026-03-01', active: true };

describe('catalogue', () => {
  test('ids are unique and every plan has the days it claims', () => {
    expect(new Set(READING_PLANS.map(p => p.id)).size).toBe(READING_PLANS.length);
    for (const p of READING_PLANS) {
      expect(p.days.length).toBe(p.durationDays);
      expect(p.days.every(day => day.items.length > 0)).toBe(true);
    }
  });

  test('every item is a valid passage inside one book', () => {
    for (const p of READING_PLANS) {
      for (const day of p.days) {
        for (const item of day.items) {
          expect(Bible.validateRange(item.startVerseId, item.endVerseId)).toBe(true);
          expect(Bible.parseVerseId(item.startVerseId).book).toBe(Bible.parseVerseId(item.endVerseId).book);
        }
      }
    }
  });

  test('book-range plans cover their books exactly once, in order', () => {
    const expectBooks = (id: string, first: number, last: number) => {
      const p = getReadingPlan(id)!;
      const items = p.days.flatMap(day => day.items);
      let expected = v(first, 1, 1);
      for (const item of items) {
        expect(item.startVerseId).toBe(expected);
        expected = Bible.getNextVerseId(item.endVerseId, true) as number;
      }
      expect(items[items.length - 1]!.endVerseId).toBe(Bible.getLastBookVerseId(last));
      expect(getPlanTotalVerses(p)).toBe(Bible.countUniqueRangeVerses(items));
    };
    expectBooks('mark-16', 41, 41);
    expectBooks('gospels-30', 40, 43);
    expectBooks('new-testament-90', 40, 66);
    expectBooks('bible-in-a-year-365', 1, 66);
  });

  test('generated days are balanced by verse count', () => {
    const p = getReadingPlan('bible-in-a-year-365')!;
    const average = getPlanTotalVerses(p) / p.durationDays;
    for (const day of p.days) {
      // A single long chapter (Psalm 119) is the only reason a day can run far over.
      expect(getPlanDayVerseCount(day)).toBeLessThan(Math.max(average * 1.8, 177));
    }
  });

  test('chapter count and end date', () => {
    expect(getPlanChapterCount(plan)).toBe(3);
    expect(getPlanChapterCount(getReadingPlan('mark-16')!)).toBe(16);
    expect(getPlanEndDate(plan, '2026-03-01')).toBe('2026-03-03');
  });
});

describe('computePlanProgress', () => {
  test('no reading: day 1, on track on the first day', () => {
    const progress = computePlanProgress(plan, enrollment, [], '2026-03-01');
    expect(progress).toMatchObject({
      status: 'on_track',
      completedDays: 0,
      currentDay: 1,
      expectedDay: 1,
      daysLeft: 3,
      isComplete: false,
    });
  });

  test('before the start date: upcoming', () => {
    expect(computePlanProgress(plan, enrollment, [], '2026-02-27').status).toBe('upcoming');
  });

  test('reading before the start date does not count', () => {
    const progress = computePlanProgress(plan, enrollment, [read('2026-02-20', 40, 5, 7)], '2026-03-01');
    expect(progress.completedDays).toBe(0);
  });

  test('a day needs every item covered, across entries', () => {
    const half = { date: '2026-03-01', startVerseId: v(40, 5, 1), endVerseId: v(40, 5, 20) };
    const rest = { date: '2026-03-01', startVerseId: v(40, 5, 21), endVerseId: v(40, 5, 48) };
    expect(computePlanProgress(plan, enrollment, [half], '2026-03-01').completedDays).toBe(0);
    expect(computePlanProgress(plan, enrollment, [half, rest], '2026-03-01').dayCompletedDates).toEqual(['2026-03-01']);
  });

  test('reading ahead completes several days on one date', () => {
    const progress = computePlanProgress(plan, enrollment, [read('2026-03-01', 40, 5, 7)], '2026-03-01');
    expect(progress.dayCompletedDates).toEqual(['2026-03-01', '2026-03-01', '2026-03-01']);
    expect(progress.isComplete).toBe(true);
    expect(progress.completedDate).toBe('2026-03-01');
    expect(progress.status).toBe('complete');
  });

  test('days are matched in order', () => {
    // Day 2 read before day 1: day 2 only counts once day 1 is done.
    const entries = [read('2026-03-01', 40, 6), read('2026-03-02', 40, 5)];
    const progress = computePlanProgress(plan, enrollment, entries, '2026-03-02');
    expect(progress.dayCompletedDates).toEqual(['2026-03-02']);
  });

  test('a repeated passage has to be read again for its later day', () => {
    const repeat: ReadingPlanDefinition = {
      id: 'repeat',
      tags: ['topical'],
      durationDays: 3,
      days: [
        { items: [{ type: 'passage', ...chapter(19, 1) }] },
        { items: [{ type: 'passage', ...chapter(19, 2) }] },
        { items: [{ type: 'passage', ...chapter(19, 1) }] },
      ],
    };
    const once = [read('2026-03-01', 19, 1), read('2026-03-02', 19, 2)];
    expect(computePlanProgress(repeat, enrollment, once, '2026-03-03').completedDays).toBe(2);
    const twice = [...once, read('2026-03-03', 19, 1)];
    expect(computePlanProgress(repeat, enrollment, twice, '2026-03-03').completedDays).toBe(3);
  });

  test('behind once yesterday is missed, ahead once tomorrow is read', () => {
    const mark = getReadingPlan('mark-16')!;
    const e = { ...enrollment, planId: mark.id };
    const behind = computePlanProgress(mark, e, [read('2026-03-01', 41, 1)], '2026-03-04');
    expect(behind).toMatchObject({ status: 'behind', scheduleDays: -2, currentDay: 2, expectedDay: 4 });
    const ahead = computePlanProgress(mark, e, [read('2026-03-01', 41, 1, 3)], '2026-03-01');
    expect(ahead).toMatchObject({ status: 'ahead', scheduleDays: 2 });
  });

  test('overdue after the last day while incomplete', () => {
    const progress = computePlanProgress(plan, enrollment, [read('2026-03-01', 40, 5)], '2026-03-05');
    expect(progress.status).toBe('overdue');
    expect(progress.daysLeft).toBe(0);
  });
});

describe('visibility and completion', () => {
  test('visible while active and incomplete, and on the day it is finished', () => {
    const done = computePlanProgress(plan, enrollment, [read('2026-03-02', 40, 5, 7)], '2026-03-02');
    expect(isPlanVisibleToday(enrollment, done, '2026-03-02')).toBe(true);
    expect(isPlanVisibleToday(enrollment, done, '2026-03-03')).toBe(false);
    const open = computePlanProgress(plan, enrollment, [], '2026-03-02');
    expect(isPlanVisibleToday(enrollment, open, '2026-03-02')).toBe(true);
    expect(isPlanVisibleToday({ ...enrollment, active: false }, open, '2026-03-02')).toBe(false);
    expect(isPlanVisibleToday(enrollment, open, '2026-02-28')).toBe(false);
  });

  test('evaluatePlanCompletions reports plans a change finished', () => {
    const before = [read('2026-03-01', 40, 5, 6)];
    const after = [...before, read('2026-03-02', 40, 7)];
    expect(evaluatePlanCompletions([enrollment], before, after, '2026-03-02')).toEqual([enrollment]);
    expect(evaluatePlanCompletions([enrollment], after, after, '2026-03-02')).toEqual([]);
    expect(evaluatePlanCompletions([{ ...enrollment, planId: 'missing' }], before, after, '2026-03-02')).toEqual([]);
  });
});
