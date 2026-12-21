import { describe, expect, test } from 'vitest';
import Bible from '../bible/index.ts';
import { bookToPassage } from '../reading-goals/passages.ts';
import type { ReadingGoal } from '../reading-goals/progress.ts';
import type { ReadingPlanEnrollment } from '../reading-plans/types.ts';
import { getGoalTodayPassages, goalToTodayCard, planToTodayCard, trackerToTodayCard } from './adapters.ts';
import { buildTodayCards } from './build.ts';
import { getReadingPlan } from '../reading-plans/catalog/index.ts';

const v = Bible.makeVerseId;
const ROMANS = 45;
const read = (date: string, book: number, c1: number, c2 = c1) => ({
  date,
  startVerseId: v(book, c1, 1),
  endVerseId: Bible.getLastBookChapterVerseId(book, c2),
});

const goal: ReadingGoal = {
  id: 'g1',
  title: 'Romans',
  passages: [bookToPassage(ROMANS)],
  startDate: '2026-03-01',
  endDate: '2026-03-16', // 16 days, 433 verses → 28 a day
  active: true,
};

const enrollment: ReadingPlanEnrollment = {
  id: 'e1',
  planId: 'sermon-on-the-mount-3',
  startDate: '2026-03-01',
  active: true,
};
const plan = getReadingPlan('sermon-on-the-mount-3')!;

describe('getGoalTodayPassages', () => {
  test('takes chapters from the first unread verse until the target is met', () => {
    const items = getGoalTodayPassages(goal, [read('2026-03-01', ROMANS, 1)], 40);
    // Romans 2 has 29 verses, so a 40-verse target also needs Romans 3.
    expect(items.map(i => Bible.parseVerseId(i.startVerseId).chapter)).toEqual([2, 3]);
  });

  test('starts a partly read chapter at its first unread verse', () => {
    const partial = { date: '2026-03-01', startVerseId: v(ROMANS, 1, 1), endVerseId: v(ROMANS, 1, 10) };
    const [first] = getGoalTodayPassages(goal, [partial], 5);
    expect(first).toMatchObject({ startVerseId: v(ROMANS, 1, 11), endVerseId: v(ROMANS, 1, 32) });
  });

  test('always offers at least one chapter and caps long lists', () => {
    expect(getGoalTodayPassages(goal, [], 0)).toHaveLength(1);
    expect(getGoalTodayPassages(goal, [], 10_000)).toHaveLength(6);
  });
});

describe('goalToTodayCard', () => {
  test("logging today's chapter ticks it off instead of moving the assignment", () => {
    const morning = [read('2026-03-01', ROMANS, 1)];
    const before = goalToTodayCard(goal, morning, '2026-03-02');
    const after = goalToTodayCard(goal, [...morning, read('2026-03-02', ROMANS, 2)], '2026-03-02');
    expect(after.items.map(i => i.startVerseId)).toEqual(before.items.map(i => i.startVerseId));
    expect(after.items[0]!.read).toBe(true);
    expect(before.items[0]!.read).toBe(false);
  });

  test('done for today once the day target is read', () => {
    const card = goalToTodayCard(goal, [read('2026-03-01', ROMANS, 1, 2)], '2026-03-01');
    expect(card.doneToday).toBe(true);
    expect(card.targetVerses).toBe(card.progress.todayTarget);
  });
});

describe('planToTodayCard', () => {
  test('shows the first day not finished this morning and keeps it once logged', () => {
    const morning = [read('2026-03-01', 40, 5)];
    const card = planToTodayCard(plan, enrollment, morning, '2026-03-02');
    expect(card.day).toBe(2);
    expect(card.items).toHaveLength(1);
    expect(card.items[0]).toMatchObject({ startVerseId: v(40, 6, 1), read: false });
    expect(card.doneToday).toBe(false);
    expect(card.targetVerses).toBe(34);

    const logged = planToTodayCard(plan, enrollment, [...morning, read('2026-03-02', 40, 6)], '2026-03-02');
    expect(logged.day).toBe(2);
    expect(logged.items[0]!.read).toBe(true);
    expect(logged.doneToday).toBe(true);
  });
});

describe('trackerToTodayCard', () => {
  test('wraps the suggestions with new-verse counts and whole-Bible percent', () => {
    const card = trackerToTodayCard([read('2026-03-01', 1, 1)], '2026-03-02', { count: 2 });
    expect(card.items).toHaveLength(2);
    expect(card.items[0]).toMatchObject({ startVerseId: v(1, 2, 1), context: { kind: 'continue' } });
    expect(card.items[0]!.newVerseCount).toBe(Bible.getChapterVerseCount(1, 2));
    expect(card.status).toBe('none');
    expect(card.doneToday).toBe(false);
  });
});

describe('buildTodayCards', () => {
  const base = { logEntries: [], currentLogEntries: [], today: '2026-03-04' };

  test('only the tracker when there are no goals or plans, with 3 suggestions', () => {
    const { cards, targetVerses } = buildTodayCards({ ...base, goals: [], enrollments: [] });
    expect(cards.map(c => c.kind)).toEqual(['tracker']);
    expect(cards[0]!.items).toHaveLength(3);
    expect(targetVerses).toBe(0);
  });

  test('orders slipped sources first, then open ones, the tracker, then done ones', () => {
    const onTrackGoal = { ...goal, id: 'g2', startDate: '2026-03-04', endDate: '2026-12-31' };
    const doneGoal = { ...goal, id: 'g3', passages: [bookToPassage(65)], startDate: '2026-03-04', endDate: '2026-03-10' };
    const logEntries = [read('2026-03-04', 65, 1)];
    const { cards } = buildTodayCards({
      ...base,
      logEntries,
      goals: [doneGoal, onTrackGoal],
      enrollments: [enrollment], // nothing read since 03-01: behind
    });
    expect(cards.map(c => c.key)).toEqual(['plan:e1', 'goal:g2', 'tracker:bible', 'goal:g3']);
    expect(cards.find(c => c.kind === 'tracker')!.items).toHaveLength(2);
  });

  test('hides inactive sources, unknown plans and finished goals', () => {
    const { cards } = buildTodayCards({
      ...base,
      goals: [{ ...goal, active: false }],
      enrollments: [{ ...enrollment, planId: 'nope' }, { ...enrollment, id: 'e2', active: false }],
    });
    expect(cards.map(c => c.kind)).toEqual(['tracker']);
  });

  test('targetVerses sums what goals and plans ask for today', () => {
    const { cards, targetVerses } = buildTodayCards({ ...base, goals: [goal], enrollments: [enrollment] });
    expect(targetVerses).toBe(cards.reduce((sum, c) => sum + c.targetVerses, 0));
    expect(targetVerses).toBeGreaterThan(0);
  });
});
