import type { ReadingPlanTag } from '../types.ts';

/**
 * Compact on-disk form of a catalogue plan: each day is a list of
 * `[startVerseId, endVerseId]` passages. `catalog/index.ts` expands it into
 * `ReadingPlanDefinition`.
 */
export type CatalogPlan = {
  id: string;
  tags: ReadingPlanTag[];
  days: Array<Array<[number, number]>>;
};
