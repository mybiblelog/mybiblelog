import type { ReadingSuggestionContext } from '../insights/reading-suggestions.ts';
import type { ReadingGoal, ReadingGoalProgress, ReadingGoalStatus } from '../reading-goals/progress.ts';
import type { PlanItem, ReadingPlanDefinition, ReadingPlanEnrollment } from '../reading-plans/types.ts';
import type { ReadingPlanProgress } from '../reading-plans/progress.ts';

export type TodaySourceKind = 'tracker' | 'goal' | 'plan';

/** Something to read today, with how much of it has been read. */
export type TodayItem = PlanItem & {
  read: boolean;
  versesRead: number;
  totalVerses: number;
  /** Bible tracker only: verses not yet read since the tracker start date. */
  newVerseCount?: number;
  /** Bible tracker only: why the passage is suggested. */
  context?: ReadingSuggestionContext;
};

type TodayCardBase = {
  /** Stable key, `${kind}:${id}`. */
  key: string;
  status: ReadingGoalStatus | 'none';
  /** 0–100 overall progress of the source. */
  percent: number;
  items: TodayItem[];
  doneToday: boolean;
  /** Verses this source asks for today (feeds the daily-goal hint). */
  targetVerses: number;
};

export type TodayGoalCard = TodayCardBase & {
  kind: 'goal';
  goal: ReadingGoal;
  progress: ReadingGoalProgress;
};

export type TodayPlanCard = TodayCardBase & {
  kind: 'plan';
  plan: ReadingPlanDefinition;
  enrollment: ReadingPlanEnrollment;
  progress: ReadingPlanProgress;
  /** 1-based plan day the items belong to. */
  day: number;
};

export type TodayTrackerCard = TodayCardBase & {
  kind: 'tracker';
};

/**
 * One card on the Today page. Every source becomes this shape, so the page
 * renders sources without knowing how each one decides what to read; a new
 * kind of source is a new adapter and union member, not a new page section.
 */
export type TodayCard = TodayGoalCard | TodayPlanCard | TodayTrackerCard;

export type TodayLogEntry = {
  date: string;
  startVerseId: number;
  endVerseId: number;
};
