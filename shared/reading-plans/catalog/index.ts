import type { ReadingPlanDefinition } from '../types.ts';
import type { CatalogPlan } from './format.ts';
import sermonOnTheMount3 from './sermon-on-the-mount-3.ts';
import psalmsOfComfort7 from './psalms-of-comfort-7.ts';
import mark16 from './mark-16.ts';
import gospels30 from './gospels-30.ts';
import newTestament90 from './new-testament-90.ts';
import bibleInAYear365 from './bible-in-a-year-365.ts';

const expand = (plan: CatalogPlan): ReadingPlanDefinition => ({
  id: plan.id,
  tags: plan.tags,
  durationDays: plan.days.length,
  days: plan.days.map(items => ({
    items: items.map(([startVerseId, endVerseId]) => ({ type: 'passage' as const, startVerseId, endVerseId })),
  })),
});

/** The plan catalogue, shortest first. */
export const READING_PLANS: ReadonlyArray<ReadingPlanDefinition> = [
  sermonOnTheMount3,
  psalmsOfComfort7,
  mark16,
  gospels30,
  newTestament90,
  bibleInAYear365,
].map(expand);

const byId = new Map(READING_PLANS.map(plan => [plan.id, plan]));

export const getReadingPlan = (id: string): ReadingPlanDefinition | undefined => byId.get(id);
