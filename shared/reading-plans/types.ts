/**
 * One thing to read on a plan day. Only Bible passages exist today; the union
 * leaves room for other kinds of content (for example devotional text) without
 * changing how days, progress or the Today page are structured.
 */
export type PlanItem = {
  type: 'passage';
  startVerseId: number;
  endVerseId: number;
};

export type PlanDay = {
  items: PlanItem[];
};

export type ReadingPlanTag = 'whole_bible' | 'old_testament' | 'new_testament' | 'gospels' | 'topical';

/**
 * A catalogue plan. Plans ship with the code (not the database) so they work
 * offline and their titles are translated like any other UI string, keyed by
 * `id`. An id is never reused for different content: changing a plan's days
 * means publishing a new id, so a reader's enrollment never shifts under them.
 */
export type ReadingPlanDefinition = {
  id: string;
  durationDays: number;
  days: PlanDay[];
  tags: ReadingPlanTag[];
};

export type ReadingPlanEnrollment = {
  id: string;
  planId: string;
  startDate: string; // 'YYYY-MM-DD'
  active: boolean;
};

export type ReadingPlanLogEntry = {
  date: string;
  startVerseId: number;
  endVerseId: number;
};
