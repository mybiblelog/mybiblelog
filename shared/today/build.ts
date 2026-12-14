import { isGoalVisibleToday, type ReadingGoal } from '../reading-goals/progress.ts';
import { getReadingPlan } from '../reading-plans/catalog/index.ts';
import { getPlanEndDate, isPlanVisibleToday } from '../reading-plans/progress.ts';
import type { ReadingPlanEnrollment } from '../reading-plans/types.ts';
import { goalToTodayCard, planToTodayCard, trackerToTodayCard } from './adapters.ts';
import type { TodayCard, TodayLogEntry } from './types.ts';

export type BuildTodayCardsInput = {
  goals: ReadonlyArray<ReadingGoal>;
  enrollments: ReadonlyArray<ReadingPlanEnrollment>;
  /** Every log entry: goals and plans bound their reading by their own start dates. */
  logEntries: ReadonlyArray<TodayLogEntry>;
  /** Entries since the tracker start date, for the Bible tracker card. */
  currentLogEntries: ReadonlyArray<TodayLogEntry>;
  today: string;
  includeDeuterocanonical?: boolean;
};

export type TodayCards = {
  cards: TodayCard[];
  /** What the goals and plans shown today ask for together, in verses. */
  targetVerses: number;
};

/** The tracker lists fewer suggestions when other sources already fill the page. */
const TRACKER_ITEMS_ALONE = 3;
const TRACKER_ITEMS_WITH_OTHERS = 2;

/**
 * Order: sources that slipped (behind or overdue) first, then the other
 * sources with reading left, then the Bible tracker, then whatever is done for
 * today. Ties go to the source that ends soonest.
 */
const rank = (card: TodayCard): number => {
  if (card.doneToday) { return 3; }
  if (card.kind === 'tracker') { return 2; }
  if (card.status === 'behind' || card.status === 'overdue') { return 0; }
  return 1;
};

const endDate = (card: TodayCard): string => {
  if (card.kind === 'goal') { return card.goal.endDate; }
  if (card.kind === 'plan') { return getPlanEndDate(card.plan, card.enrollment.startDate); }
  return '9999-12-31';
};

export const buildTodayCards = ({
  goals,
  enrollments,
  logEntries,
  currentLogEntries,
  today,
  includeDeuterocanonical = false,
}: BuildTodayCardsInput): TodayCards => {
  const sourceCards: TodayCard[] = [];

  for (const goal of goals) {
    const card = goalToTodayCard(goal, logEntries, today);
    if (isGoalVisibleToday(goal, card.progress, today)) {
      sourceCards.push(card);
    }
  }

  for (const enrollment of enrollments) {
    const plan = getReadingPlan(enrollment.planId);
    if (!plan) { continue; }
    const card = planToTodayCard(plan, enrollment, logEntries, today);
    if (isPlanVisibleToday(enrollment, card.progress, today)) {
      sourceCards.push(card);
    }
  }

  const tracker = trackerToTodayCard(currentLogEntries, today, {
    includeDeuterocanonical,
    count: sourceCards.length ? TRACKER_ITEMS_WITH_OTHERS : TRACKER_ITEMS_ALONE,
  });

  const cards = [...sourceCards, tracker].sort((a, b) =>
    rank(a) - rank(b) || endDate(a).localeCompare(endDate(b)));

  return {
    cards,
    targetVerses: sourceCards.reduce((sum, card) => sum + card.targetVerses, 0),
  };
};
