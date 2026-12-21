import Bible from '../bible/index.ts';
import { computeBibleProgress } from '../bible/progress.ts';
import { getReadingSuggestions } from '../insights/reading-suggestions.ts';
import { computeGoalProgress, type ReadingGoal } from '../reading-goals/progress.ts';
import {
  computePlanProgress,
  getItemVersesRead,
  getPlanDayVerseCount,
  getPlanItemVerseCount,
} from '../reading-plans/progress.ts';
import type { PlanItem, ReadingPlanDefinition, ReadingPlanEnrollment } from '../reading-plans/types.ts';
import type { TodayGoalCard, TodayItem, TodayLogEntry, TodayPlanCard, TodayTrackerCard } from './types.ts';

/*
 * Each adapter fixes today's assignment from the reading logged *before*
 * today, then marks items read using every entry. Logging a passage therefore
 * ticks it off instead of pulling the next passage onto the card.
 */

/** Most chapters a goal card lists, so an overdue goal (whose target is everything left) stays readable. */
export const MAX_GOAL_ITEMS = 6;

const toItem = (
  passage: { startVerseId: number; endVerseId: number },
  ranges: ReadonlyArray<TodayLogEntry>,
): TodayItem => {
  const item: PlanItem = { type: 'passage', startVerseId: passage.startVerseId, endVerseId: passage.endVerseId };
  const totalVerses = getPlanItemVerseCount(item);
  const versesRead = getItemVersesRead(item, ranges);
  return { ...item, totalVerses, versesRead, read: versesRead >= totalVerses };
};

/**
 * Today's chapters for a goal: from the first verse left this morning, in goal
 * order and one chapter at a time, until the day's target is reached (always
 * at least one chapter).
 */
export const getGoalTodayPassages = (
  goal: Pick<ReadingGoal, 'passages' | 'startDate'>,
  morningEntries: ReadonlyArray<TodayLogEntry>,
  targetVerses: number,
  maxItems = MAX_GOAL_ITEMS,
): PlanItem[] => {
  const counted = morningEntries.filter(entry => entry.date >= goal.startDate);
  const result: PlanItem[] = [];
  let planned = 0;
  for (const passage of goal.passages) {
    let cursor = passage.startVerseId;
    while (cursor && cursor <= passage.endVerseId) {
      const { book, chapter } = Bible.parseVerseId(cursor);
      const chapterEnd = Math.min(passage.endVerseId, Bible.getLastBookChapterVerseId(book, chapter));
      const slice: PlanItem = { type: 'passage', startVerseId: cursor, endVerseId: chapterEnd };
      const total = getPlanItemVerseCount(slice);
      const unread = total - getItemVersesRead(slice, counted);
      if (unread > 0) {
        // Start a partly read chapter at its first unread verse.
        let start = slice.startVerseId;
        while (start < chapterEnd && getItemVersesRead({ ...slice, startVerseId: start, endVerseId: start }, counted) > 0) {
          start = Bible.getNextVerseId(start, true);
        }
        result.push({ ...slice, startVerseId: start });
        planned += unread;
        if (planned >= targetVerses || result.length >= maxItems) { return result; }
      }
      cursor = Bible.getNextVerseId(chapterEnd, true);
    }
  }
  return result;
};

export const goalToTodayCard = (
  goal: ReadingGoal,
  logEntries: ReadonlyArray<TodayLogEntry>,
  today: string,
): TodayGoalCard => {
  const progress = computeGoalProgress(goal, logEntries, today);
  const morning = logEntries.filter(entry => entry.date < today);
  const items = progress.status === 'upcoming'
    ? []
    : getGoalTodayPassages(goal, morning, progress.todayTarget)
      .map(item => toItem(item, logEntries.filter(entry => entry.date >= goal.startDate)));
  const allRead = items.length > 0 && items.every(item => item.read);
  const doneToday = progress.isComplete ||
    (progress.todayTarget > 0 && progress.versesReadToday >= progress.todayTarget) ||
    allRead;
  const targetVerses = progress.status === 'overdue'
    ? items.reduce((sum, item) => sum + item.totalVerses, 0)
    : progress.todayTarget;
  return {
    kind: 'goal',
    key: `goal:${goal.id}`,
    goal,
    progress,
    status: progress.status,
    percent: progress.percent,
    items,
    doneToday,
    targetVerses,
  };
};

export const planToTodayCard = (
  plan: ReadingPlanDefinition,
  enrollment: ReadingPlanEnrollment,
  logEntries: ReadonlyArray<TodayLogEntry>,
  today: string,
): TodayPlanCard => {
  const progress = computePlanProgress(plan, enrollment, logEntries, today);
  const morning = computePlanProgress(plan, enrollment, logEntries.filter(entry => entry.date < today), today);
  const dayIndex = Math.min(plan.durationDays - 1, morning.completedDays);
  // Reading counts toward a day from the date the day before it was finished.
  const windowStart = morning.dayCompletedDates[morning.completedDays - 1] ?? enrollment.startDate;
  const windowEntries = logEntries.filter(entry => entry.date >= windowStart);
  const items = morning.isComplete ? [] : plan.days[dayIndex]!.items.map(item => toItem(item, windowEntries));
  return {
    kind: 'plan',
    key: `plan:${enrollment.id}`,
    plan,
    enrollment,
    progress,
    day: dayIndex + 1,
    status: progress.status,
    percent: progress.percent,
    items,
    doneToday: progress.isComplete || progress.completedDays > morning.completedDays,
    targetVerses: morning.isComplete ? 0 : getPlanDayVerseCount(plan.days[dayIndex]!),
  };
};

/**
 * The Bible tracker: the reader's whole-Bible progress since their tracker
 * start date, with the general suggestions (continue where you left off, then
 * the NT / OT / Wisdom paths). It sets no daily target of its own; the daily
 * verse goal plays that role.
 */
export const trackerToTodayCard = (
  currentLogEntries: ReadonlyArray<TodayLogEntry>,
  today: string,
  { includeDeuterocanonical = false, count = 3 }: { includeDeuterocanonical?: boolean; count?: number } = {},
): TodayTrackerCard => {
  const throughToday = currentLogEntries.filter(entry => entry.date <= today);
  const uniqueThroughToday = Bible.countUniqueRangeVerses(throughToday);
  const items: TodayItem[] = getReadingSuggestions([...currentLogEntries], today)
    .slice(0, count)
    .map((suggestion) => {
      const totalVerses = Bible.countRangeVerses(suggestion.startVerseId, suggestion.endVerseId);
      return {
        type: 'passage',
        startVerseId: suggestion.startVerseId,
        endVerseId: suggestion.endVerseId,
        totalVerses,
        versesRead: 0,
        read: false,
        context: suggestion.context,
        newVerseCount: Bible.countUniqueRangeVerses([...throughToday, suggestion]) - uniqueThroughToday,
      };
    });
  return {
    kind: 'tracker',
    key: 'tracker:bible',
    status: 'none',
    percent: computeBibleProgress(currentLogEntries, { includeDeuterocanonical }).percentage,
    items,
    doneToday: false,
    targetVerses: 0,
  };
};
