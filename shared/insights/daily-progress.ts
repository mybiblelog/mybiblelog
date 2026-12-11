import Bible from '../bible/index.js';

type VerseRange = { startVerseId: number; endVerseId: number };

/** `passage` plus how many of its verses aren't already covered by `prior`. */
export function withNewVerseCount<P extends VerseRange>(
  prior: readonly VerseRange[],
  passage: P,
): P & { newVerseCount: number } {
  return withNewVerseCounts(prior, [passage])[0]!;
}

/** `withNewVerseCount` for many passages against the same `prior`, each counted independently. */
export function withNewVerseCounts<P extends VerseRange>(
  prior: readonly VerseRange[],
  passages: readonly P[],
): Array<P & { newVerseCount: number }> {
  const before = Bible.countUniqueRangeVerses(prior.slice());
  return passages.map(passage => ({
    ...passage,
    newVerseCount: Bible.countUniqueRangeVerses([...prior, passage]) - before,
  }));
}

/** Whole-number percentage of `goal`; 0 when there is no goal. */
export function percentOfGoal(verses: number, goal: number): number {
  if (!goal) { return 0; }
  return Number((verses / goal * 100).toFixed(0));
}

/**
 * Today's entries, each with how many verses it adds beyond what was read
 * before today, and the unique verses read today.
 */
export function getTodayProgress<E extends VerseRange & { date: string }>(
  currentEntries: readonly E[],
  today: string,
): { logEntriesForToday: Array<E & { newVerseCount: number }>; versesReadToday: number } {
  const throughYesterday = currentEntries.filter(e => e.date < today);
  const logEntriesForToday = withNewVerseCounts(throughYesterday, currentEntries.filter(e => e.date === today));
  return {
    logEntriesForToday,
    versesReadToday: Bible.countUniqueRangeVerses(logEntriesForToday),
  };
}
