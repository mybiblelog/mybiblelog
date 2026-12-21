import Bible from '../bible/index.ts';
import { cropRangesByPassage, filterRangesByPassage } from '../insights/reading-suggestions.ts';
import { addDays, inclusiveDays, type ReadingGoalStatus } from '../reading-goals/progress.ts';
import { getReadingPlan } from './catalog/index.ts';
import type {
  PlanDay,
  PlanItem,
  ReadingPlanDefinition,
  ReadingPlanEnrollment,
  ReadingPlanLogEntry,
} from './types.ts';

export type ReadingPlanProgress = {
  /** Same vocabulary as goals so both share status UI. */
  status: ReadingGoalStatus;
  /** Whole days ahead of (positive) or behind (negative) the schedule; 0 otherwise. */
  scheduleDays: number;
  completedDays: number;
  /** 1-based: the first day not yet complete (the last day once complete). */
  currentDay: number;
  /** 1-based: the day the schedule assigns to today, clamped to the plan. */
  expectedDay: number;
  /** Scheduled days from today through the plan's last day (0 once past it). */
  daysLeft: number;
  /** 0–100, by days completed. */
  percent: number;
  isComplete: boolean;
  completedDate: string | null;
  /** Completion date of each completed day, in day order. */
  dayCompletedDates: string[];
};

/** Verses an item covers (non-passage items, when they exist, count as 0). */
export const getPlanItemVerseCount = (item: PlanItem): number =>
  Bible.countRangeVerses(item.startVerseId, item.endVerseId);

export const getPlanDayVerseCount = (day: PlanDay): number =>
  day.items.reduce((sum, item) => sum + getPlanItemVerseCount(item), 0);

export const getPlanTotalVerses = (plan: ReadingPlanDefinition): number =>
  plan.days.reduce((sum, day) => sum + getPlanDayVerseCount(day), 0);

export const getPlanChapterCount = (plan: ReadingPlanDefinition): number =>
  plan.days.reduce((sum, day) => sum + day.items.reduce((s, item) => {
    const start = Bible.parseVerseId(item.startVerseId);
    const end = Bible.parseVerseId(item.endVerseId);
    return s + (end.chapter - start.chapter + 1);
  }, 0), 0);

/** The plan's last scheduled date. */
export const getPlanEndDate = (plan: ReadingPlanDefinition, startDate: string): string =>
  addDays(startDate, plan.durationDays - 1);

/** Unique verses of `item` covered by `ranges`. */
export const getItemVersesRead = (
  item: PlanItem,
  ranges: ReadonlyArray<{ startVerseId: number; endVerseId: number }>,
): number => {
  const cropped = cropRangesByPassage(filterRangesByPassage([...ranges], item), item);
  return cropped.length ? Bible.countUniqueRangeVerses(cropped) : 0;
};

const isDayCovered = (
  day: PlanDay,
  ranges: ReadonlyArray<{ startVerseId: number; endVerseId: number }>,
): boolean => day.items.every(item => getItemVersesRead(item, ranges) >= getPlanItemVerseCount(item));

/**
 * Matches reading to plan days in order. Day k completes on the earliest date
 * d, on or after the date day k-1 completed, by which the reading logged in
 * that window covers all of day k. Starting each day's window where the last
 * one ended (rather than at the plan start) lets a plan repeat a passage and
 * still need it read again.
 */
const matchDays = (
  plan: ReadingPlanDefinition,
  startDate: string,
  logEntries: ReadonlyArray<ReadingPlanLogEntry>,
): string[] => {
  const byDate = new Map<string, ReadingPlanLogEntry[]>();
  for (const entry of logEntries) {
    if (entry.date < startDate) { continue; }
    const bucket = byDate.get(entry.date);
    if (bucket) { bucket.push(entry); }
    else { byDate.set(entry.date, [entry]); }
  }
  const dates = [...byDate.keys()].sort();

  const completed: string[] = [];
  let windowStart = 0;
  for (const day of plan.days) {
    const window: ReadingPlanLogEntry[] = [];
    let found = -1;
    for (let i = windowStart; i < dates.length; i++) {
      window.push(...byDate.get(dates[i]!)!);
      if (isDayCovered(day, window)) {
        found = i;
        break;
      }
    }
    if (found === -1) { break; }
    completed.push(dates[found]!);
    windowStart = found;
  }
  return completed;
};

export const computePlanProgress = (
  plan: ReadingPlanDefinition,
  enrollment: Pick<ReadingPlanEnrollment, 'startDate'>,
  logEntries: ReadonlyArray<ReadingPlanLogEntry>,
  today: string,
): ReadingPlanProgress => {
  const dayCompletedDates = matchDays(plan, enrollment.startDate, logEntries);
  const completedDays = dayCompletedDates.length;
  const isComplete = completedDays >= plan.durationDays;
  const started = today >= enrollment.startDate;
  const endDate = getPlanEndDate(plan, enrollment.startDate);
  const expectedDay = Math.min(plan.durationDays, Math.max(1, inclusiveDays(enrollment.startDate, today)));

  let status: ReadingGoalStatus = 'on_track';
  let scheduleDays = 0;
  if (isComplete) { status = 'complete'; }
  else if (!started) { status = 'upcoming'; }
  else if (today > endDate) { status = 'overdue'; }
  else if (completedDays < expectedDay - 1) {
    status = 'behind';
    scheduleDays = completedDays - (expectedDay - 1);
  }
  else if (completedDays > expectedDay) {
    status = 'ahead';
    scheduleDays = completedDays - expectedDay;
  }

  return {
    status,
    scheduleDays,
    completedDays,
    currentDay: Math.min(plan.durationDays, completedDays + 1),
    expectedDay,
    daysLeft: started ? inclusiveDays(today, endDate) : plan.durationDays,
    percent: (completedDays / plan.durationDays) * 100,
    isComplete,
    completedDate: isComplete ? dayCompletedDates[plan.durationDays - 1]! : null,
    dayCompletedDates,
  };
};

/** Active plans show from their start date until the day they are finished. */
export const isPlanVisibleToday = (
  enrollment: Pick<ReadingPlanEnrollment, 'active' | 'startDate'>,
  progress: Pick<ReadingPlanProgress, 'isComplete' | 'completedDate'>,
  today: string,
): boolean => {
  if (!enrollment.active || today < enrollment.startDate) { return false; }
  return !progress.isComplete || progress.completedDate === today;
};

/** Active enrollments that a log change moved from incomplete to complete. */
export const evaluatePlanCompletions = <T extends ReadingPlanEnrollment>(
  enrollments: ReadonlyArray<T>,
  before: ReadonlyArray<ReadingPlanLogEntry>,
  after: ReadonlyArray<ReadingPlanLogEntry>,
  today: string,
): T[] => enrollments.filter((enrollment) => {
  const plan = getReadingPlan(enrollment.planId);
  return Boolean(plan) &&
    enrollment.active &&
    !computePlanProgress(plan!, enrollment, before, today).isComplete &&
    computePlanProgress(plan!, enrollment, after, today).isComplete;
});
