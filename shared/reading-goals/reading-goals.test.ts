import { describe, expect, test } from 'vitest';
import Bible from '../bible/index.js';
import {
  bookToPassage,
  isWholeBookPassage,
  validateGoalPassages,
} from './passages.js';
import {
  addDays,
  computeGoalChartSeries,
  computeGoalProgress,
  evaluateGoalCompletions,
  getDefaultEndDate,
  getGoalTotalVerses,
  getRequiredVersesPerDay,
  getUnreadBooksOutsideCanon,
  inclusiveDays,
  isGoalVisibleToday,
  type ReadingGoal,
} from './progress.js';
import { READING_GOAL_TEMPLATES, getTemplateBookIndexes, getTemplatePassages } from './templates.js';

const JUDE = 65;
const PHILEMON = 57;
const TOBIT = 67;
const SIRACH = 72;
const v = Bible.makeVerseId;
const judeVerses = Bible.getBookVerseCount(JUDE); // 25

const makeGoal = (overrides: Partial<ReadingGoal> = {}): ReadingGoal => ({
  id: 'g1',
  title: 'Goal',
  passages: [bookToPassage(JUDE)],
  startDate: '2026-01-01',
  endDate: '2026-01-05',
  active: true,
  ...overrides,
});

const entry = (date: string, book: number, c1: number, v1: number, c2: number, v2: number) => ({
  date,
  startVerseId: v(book, c1, v1),
  endVerseId: v(book, c2, v2),
});

describe('dates', () => {
  test('addDays and inclusiveDays use calendar days', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(inclusiveDays('2026-01-01', '2026-01-01')).toBe(1);
    expect(inclusiveDays('2026-01-01', '2026-01-10')).toBe(10);
    expect(inclusiveDays('2026-01-10', '2026-01-01')).toBe(0);
  });

  test('default end date counts the start day as day 1', () => {
    expect(getDefaultEndDate('2026-01-01', 100, 50)).toBe('2026-01-02');
    expect(getDefaultEndDate('2026-01-01', 101, 50)).toBe('2026-01-03');
  });

  test('default end date is the start date when the daily goal exceeds the total', () => {
    expect(getDefaultEndDate('2026-01-01', 25, 86)).toBe('2026-01-01');
  });

  test('required pace divides by the inclusive day count', () => {
    expect(getRequiredVersesPerDay(100, '2026-01-01', '2026-01-04')).toBe(25);
  });
});

describe('passages', () => {
  test('whole book round trip', () => {
    const passage = bookToPassage(JUDE);
    expect(isWholeBookPassage(passage)).toBe(true);
    expect(isWholeBookPassage({ ...passage, endVerseId: v(JUDE, 1, 10) })).toBe(false);
  });

  test('validation', () => {
    expect(validateGoalPassages([bookToPassage(JUDE)])).toEqual([]);
    expect(validateGoalPassages([])).toEqual(['empty']);
    expect(validateGoalPassages([bookToPassage(JUDE), bookToPassage(JUDE)])).toEqual(['overlap']);
    expect(validateGoalPassages([{ startVerseId: v(JUDE, 1, 1), endVerseId: v(JUDE, 1, 3) }]))
      .toEqual(['not_whole_book']);
    expect(validateGoalPassages(
      [{ startVerseId: v(JUDE, 1, 1), endVerseId: v(JUDE, 1, 3) }],
      { wholeBooksOnly: false },
    )).toEqual([]);
    expect(validateGoalPassages([{ startVerseId: v(JUDE, 1, 5), endVerseId: v(JUDE, 1, 3) }]))
      .toEqual(['invalid_range']);
  });
});

describe('templates', () => {
  const templateBooks = (includeDeuterocanonical: boolean) => Object.fromEntries(
    READING_GOAL_TEMPLATES.map(t => [t.id, getTemplateBookIndexes(t.id, includeDeuterocanonical)]),
  );

  test('book lists', () => {
    const books = templateBooks(false);
    expect(books.whole_bible).toHaveLength(66);
    expect(books.old_testament).toEqual(Array.from({ length: 39 }, (_, i) => i + 1));
    expect(books.new_testament![0]).toBe(40);
    expect(books.new_testament).toHaveLength(27);
    expect(books.gospels).toEqual([40, 41, 42, 43]);
    expect(books.wisdom).toEqual([18, 19, 20, 21, 22]);
    expect(books.deuterocanonical).toEqual([]);
  });

  test('book lists with deuterocanonical books, in canonical order', () => {
    const books = templateBooks(true);
    expect(books.whole_bible).toEqual(Bible.getBooksForCanon(true).map(b => b.bibleOrder));
    expect(books.whole_bible).toHaveLength(77);
    expect(books.old_testament).toHaveLength(50);
    const nehemiah = books.old_testament!.indexOf(16);
    expect(books.old_testament![nehemiah + 1]).toBe(TOBIT);
    expect(books.new_testament).toEqual(templateBooks(false).new_testament);
    expect(books.gospels).toEqual([40, 41, 42, 43]);
    expect(books.wisdom).toEqual([18, 19, 20, 21, 22, 71, 72]);
    expect(books.deuterocanonical).toEqual(Bible.getBooksForCanon(true).filter(b => b.deuterocanonical).map(b => b.bibleOrder));
    expect(books.deuterocanonical).toHaveLength(11);
    expect(getGoalTotalVerses(getTemplatePassages('whole_bible', true))).toBe(Bible.getTotalVerseCount(true));
  });

  test('a goal may hold every book of the full canon', () => {
    expect(validateGoalPassages(getTemplatePassages('whole_bible', true))).toEqual([]);
    expect(validateGoalPassages([bookToPassage(TOBIT)])).toEqual([]);
  });

  test('verse totals', () => {
    expect(getGoalTotalVerses(getTemplatePassages('whole_bible'))).toBe(Bible.getTotalVerseCount());
    const ot = getGoalTotalVerses(getTemplatePassages('old_testament'));
    const nt = getGoalTotalVerses(getTemplatePassages('new_testament'));
    expect(ot + nt).toBe(Bible.getTotalVerseCount());
    const gospels = [40, 41, 42, 43].reduce((sum, b) => sum + Bible.getBookVerseCount(b), 0);
    expect(getGoalTotalVerses(getTemplatePassages('gospels'))).toBe(gospels);
    expect(getTemplatePassages('unknown')).toEqual([]);
  });
});

describe('computeGoalProgress', () => {
  test('no reading', () => {
    const progress = computeGoalProgress(makeGoal(), [], '2026-01-03');
    expect(progress.versesRead).toBe(0);
    expect(progress.totalVerses).toBe(judeVerses);
    expect(progress.isComplete).toBe(false);
    expect(progress.averagePerDay).toBe(0);
    expect(progress.projectedFinishDate).toBeNull();
    expect(progress.requiredPerDay).toBe(judeVerses / 5);
    expect(progress.nextUp).toEqual({ startVerseId: v(JUDE, 1, 1), endVerseId: v(JUDE, 1, 25) });
  });

  test('ignores reading before the start date and outside the goal', () => {
    const progress = computeGoalProgress(makeGoal(), [
      entry('2025-12-31', JUDE, 1, 1, 1, 25),
      entry('2026-01-02', PHILEMON, 1, 1, 1, 25),
    ], '2026-01-03');
    expect(progress.versesRead).toBe(0);
  });

  test('counts duplicate and overlapping entries once', () => {
    const progress = computeGoalProgress(makeGoal(), [
      entry('2026-01-01', JUDE, 1, 1, 1, 10),
      entry('2026-01-02', JUDE, 1, 1, 1, 10),
      entry('2026-01-02', JUDE, 1, 5, 1, 12),
    ], '2026-01-02');
    expect(progress.versesRead).toBe(12);
    expect(progress.averagePerDay).toBe(6);
    // 25 verses at 6/day → 5 days → Jan 5.
    expect(progress.projectedFinishDate).toBe('2026-01-05');
    expect(progress.nextUp).toEqual({ startVerseId: v(JUDE, 1, 13), endVerseId: v(JUDE, 1, 25) });
  });

  test('clips an entry spanning a goal book and a non-goal book', () => {
    const goal = makeGoal({ passages: [bookToPassage(66)] });
    const progress = computeGoalProgress(goal, [
      { date: '2026-01-01', startVerseId: v(JUDE, 1, 20), endVerseId: v(66, 1, 3) },
    ], '2026-01-01');
    expect(progress.versesRead).toBe(3);
  });

  test('next up stops before the next covered verse and follows passage order', () => {
    const goal = makeGoal({ passages: [bookToPassage(JUDE), bookToPassage(PHILEMON)] });
    const progress = computeGoalProgress(goal, [
      entry('2026-01-01', JUDE, 1, 1, 1, 3),
      entry('2026-01-01', JUDE, 1, 10, 1, 25),
    ], '2026-01-01');
    expect(progress.nextUp).toEqual({ startVerseId: v(JUDE, 1, 4), endVerseId: v(JUDE, 1, 9) });
    expect(progress.perPassage.map(p => p.versesRead)).toEqual([19, 0]);
  });

  test('completion date and late completion', () => {
    const progress = computeGoalProgress(makeGoal(), [
      entry('2026-01-02', JUDE, 1, 1, 1, 10),
      entry('2026-01-09', JUDE, 1, 11, 1, 25),
      entry('2026-01-10', JUDE, 1, 1, 1, 25),
    ], '2026-01-20');
    expect(progress.isComplete).toBe(true);
    expect(progress.completedDate).toBe('2026-01-09');
    expect(progress.projectedFinishDate).toBe('2026-01-09');
    expect(progress.averagePerDay).toBe(25 / 9);
    expect(progress.nextUp).toBeNull();
    expect(progress.percent).toBe(100);
  });

  test('overdue incomplete goal keeps averaging over elapsed days', () => {
    const progress = computeGoalProgress(makeGoal(), [entry('2026-01-01', JUDE, 1, 1, 1, 10)], '2026-01-10');
    expect(progress.averagePerDay).toBe(1);
    expect(progress.projectedFinishDate).toBe('2026-01-25');
  });

  test('goal starting today', () => {
    const goal = makeGoal({ startDate: '2026-01-03', endDate: '2026-01-03' });
    const progress = computeGoalProgress(goal, [entry('2026-01-03', JUDE, 1, 1, 1, 5)], '2026-01-03');
    expect(progress.averagePerDay).toBe(5);
    expect(progress.requiredPerDay).toBe(judeVerses);
  });
});

describe('schedule status and today target', () => {
  // Jude over five days is 5 verses a day; "today" is day 3.
  const today = '2026-01-03';
  const progressAfter = (...entries: ReturnType<typeof entry>[]) => computeGoalProgress(makeGoal(), entries, today);

  test('on track when yesterday\'s mark is met; today\'s target spreads what is left over the days left', () => {
    const progress = progressAfter(entry('2026-01-02', JUDE, 1, 1, 1, 10));
    expect(progress).toMatchObject({ status: 'on_track', scheduleDays: 0, daysLeft: 3, todayTarget: 5, versesReadToday: 0, versesRemaining: 15 });
  });

  test('behind by whole days, and the target grows to catch up', () => {
    const progress = progressAfter(entry('2026-01-01', JUDE, 1, 1, 1, 5));
    expect(progress).toMatchObject({ status: 'behind', scheduleDays: -1, todayTarget: 7 });
    expect(progressAfter()).toMatchObject({ status: 'behind', scheduleDays: -2, todayTarget: 9 });
  });

  test('a little short of yesterday\'s mark still counts as on track', () => {
    expect(progressAfter(entry('2026-01-01', JUDE, 1, 1, 1, 8))).toMatchObject({ status: 'on_track', scheduleDays: 0 });
    expect(progressAfter(entry('2026-01-01', JUDE, 1, 1, 1, 7))).toMatchObject({ status: 'behind', scheduleDays: -1 });
  });

  test('reading today counts toward today without moving the target', () => {
    const progress = progressAfter(entry('2026-01-02', JUDE, 1, 1, 1, 10), entry(today, JUDE, 1, 11, 1, 13));
    expect(progress).toMatchObject({ status: 'on_track', todayTarget: 5, versesReadToday: 3 });
  });

  test('ahead once today plus another full day is done', () => {
    expect(progressAfter(entry(today, JUDE, 1, 1, 1, 15))).toMatchObject({ status: 'on_track', scheduleDays: 0 });
    expect(progressAfter(entry(today, JUDE, 1, 1, 1, 20))).toMatchObject({ status: 'ahead', scheduleDays: 1 });
  });

  test('upcoming goals have no target and count the whole plan as days left', () => {
    const progress = computeGoalProgress(makeGoal(), [], '2025-12-30');
    expect(progress).toMatchObject({ status: 'upcoming', todayTarget: 0, daysLeft: 5 });
  });

  test('overdue goals target everything left', () => {
    const progress = computeGoalProgress(makeGoal(), [entry('2026-01-01', JUDE, 1, 1, 1, 5)], '2026-01-09');
    expect(progress).toMatchObject({ status: 'overdue', daysLeft: 0, todayTarget: 20 });
  });

  test('complete goals have no target', () => {
    const progress = progressAfter(entry('2026-01-02', JUDE, 1, 1, 1, judeVerses));
    expect(progress).toMatchObject({ status: 'complete', todayTarget: 0, versesRemaining: 0 });
  });
});

describe('isGoalVisibleToday', () => {
  const incomplete = { isComplete: false, completedDate: null };
  test('active goals show from the start date and past the end date while incomplete', () => {
    const goal = makeGoal();
    expect(isGoalVisibleToday(goal, incomplete, '2025-12-31')).toBe(false);
    expect(isGoalVisibleToday(goal, incomplete, '2026-01-01')).toBe(true);
    expect(isGoalVisibleToday(goal, incomplete, '2026-02-01')).toBe(true);
    expect(isGoalVisibleToday({ ...goal, active: false }, incomplete, '2026-01-02')).toBe(false);
  });

  test('completed goals show through the later of end and completion dates', () => {
    const goal = makeGoal();
    const early = { isComplete: true, completedDate: '2026-01-02' };
    expect(isGoalVisibleToday(goal, early, '2026-01-05')).toBe(true);
    expect(isGoalVisibleToday(goal, early, '2026-01-06')).toBe(false);
    const late = { isComplete: true, completedDate: '2026-01-09' };
    expect(isGoalVisibleToday(goal, late, '2026-01-09')).toBe(true);
    expect(isGoalVisibleToday(goal, late, '2026-01-10')).toBe(false);
  });
});

describe('computeGoalChartSeries', () => {
  test('cumulative counts through today, null afterwards', () => {
    const series = computeGoalChartSeries(makeGoal(), [
      entry('2026-01-01', JUDE, 1, 1, 1, 5),
      entry('2026-01-03', JUDE, 1, 1, 1, 8),
    ], '2026-01-03');
    expect(series).toEqual([
      { date: '2026-01-01', count: 5 },
      { date: '2026-01-02', count: 5 },
      { date: '2026-01-03', count: 8 },
      { date: '2026-01-04', count: null },
      { date: '2026-01-05', count: null },
    ]);
  });

  test('extends to today when overdue', () => {
    const series = computeGoalChartSeries(makeGoal(), [], '2026-01-07');
    expect(series).toHaveLength(7);
    expect(series[6]).toEqual({ date: '2026-01-07', count: 0 });
  });
});

describe('evaluateGoalCompletions', () => {
  test('returns active goals newly completed by a change', () => {
    const goals = [makeGoal(), makeGoal({ id: 'g2', active: false })];
    const before = [entry('2026-01-01', JUDE, 1, 1, 1, 20)];
    const after = [...before, entry('2026-01-02', JUDE, 1, 21, 1, 25)];
    expect(evaluateGoalCompletions(goals, before, after, '2026-01-02').map(g => g.id)).toEqual(['g1']);
    expect(evaluateGoalCompletions(goals, after, after, '2026-01-02')).toEqual([]);
  });
});

describe('deuterocanonical books in goals', () => {
  const tobitVerses = Bible.getBookVerseCount(TOBIT);
  const tobitGoal = (passages = [bookToPassage(TOBIT), bookToPassage(JUDE)]) => makeGoal({ passages });
  const readAllOfTobit = entry('2026-01-01', TOBIT, 1, 1, 14, Bible.getChapterVerseCount(TOBIT, 14));

  test('progress counts deuterocanonical reading without consulting the canon setting', () => {
    const progress = computeGoalProgress(tobitGoal(), [readAllOfTobit], '2026-01-02');
    expect(progress.totalVerses).toBe(tobitVerses + judeVerses);
    expect(progress.versesRead).toBe(tobitVerses);
    expect(progress.nextUp).toEqual({ startVerseId: v(JUDE, 1, 1), endVerseId: v(JUDE, 1, 25) });
  });

  test('next up walks into a deuterocanonical book in passage order', () => {
    const goal = tobitGoal([bookToPassage(JUDE), bookToPassage(TOBIT)]);
    const progress = computeGoalProgress(goal, [entry('2026-01-01', JUDE, 1, 1, 1, 25)], '2026-01-01');
    expect(progress.nextUp).toEqual({ startVerseId: v(TOBIT, 1, 1), endVerseId: Bible.getLastBookChapterVerseId(TOBIT, 1) });
  });

  test('completing a deuterocanonical book completes the goal', () => {
    const goal = tobitGoal([bookToPassage(TOBIT)]);
    expect(evaluateGoalCompletions([goal], [], [readAllOfTobit], '2026-01-01').map(g => g.id)).toEqual(['g1']);
  });

  describe('getUnreadBooksOutsideCanon', () => {
    const unread = (goal: ReadingGoal, entries: ReturnType<typeof entry>[], includeDeuterocanonical: boolean) =>
      getUnreadBooksOutsideCanon(computeGoalProgress(goal, entries, '2026-01-02'), includeDeuterocanonical);

    test('nothing when the canon includes deuterocanonical books', () => {
      expect(unread(tobitGoal(), [], true)).toEqual([]);
    });

    test('unread or partly read deuterocanonical books when the canon excludes them', () => {
      expect(unread(tobitGoal(), [], false)).toEqual([TOBIT]);
      expect(unread(tobitGoal(), [entry('2026-01-01', TOBIT, 1, 1, 1, 5)], false)).toEqual([TOBIT]);
    });

    test('nothing once the deuterocanonical books are fully read', () => {
      expect(unread(tobitGoal(), [readAllOfTobit], false)).toEqual([]);
    });

    test('common-canon books never count', () => {
      expect(unread(makeGoal(), [], false)).toEqual([]);
    });

    test('a goal of only deuterocanonical books', () => {
      const goal = tobitGoal([bookToPassage(TOBIT), bookToPassage(SIRACH)]);
      expect(unread(goal, [], false)).toEqual([TOBIT, SIRACH]);
    });
  });
});
