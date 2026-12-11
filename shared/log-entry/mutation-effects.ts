import { evaluateAchievement, type AchievementEvent, type CompletionLogEntry } from './rules.js';

export type LogEntryMutation = {
  /**
   * Book of the created/updated entry, whose completion is evaluated. Omit for
   * deletes, which can't complete anything.
   */
  bookIndex?: number;
  /** Look-back-window entries before and after the mutation. */
  before: readonly CompletionLogEntry[];
  after: readonly CompletionLogEntry[];
  includeDeuterocanonical: boolean;
};

export type LogEntryMutationEffects = {
  /** Celebrate a book or whole-Bible completion the mutation caused. */
  onAchievement: (achievement: NonNullable<AchievementEvent>) => void;
  /** Rebuild reading suggestions; awaited before counts are recomputed. */
  refreshSuggestions?: () => void | Promise<void>;
  /** Recompute per-date verse counts; started, not awaited. */
  recomputeCounts?: () => void | Promise<void>;
};

/**
 * What follows every log-entry write, in order: celebrate any completion, then
 * refresh suggestions, then kick off the verse-count recompute. The achievement
 * is dispatched synchronously, before this function first awaits.
 */
export async function runLogEntryMutationEffects(
  mutation: LogEntryMutation,
  effects: LogEntryMutationEffects,
): Promise<void> {
  if (mutation.bookIndex !== undefined) {
    const achievement = evaluateAchievement(mutation.bookIndex, mutation.before, mutation.after, {
      includeDeuterocanonical: mutation.includeDeuterocanonical,
    });
    if (achievement) {
      effects.onAchievement(achievement);
    }
  }
  await effects.refreshSuggestions?.();
  void effects.recomputeCounts?.();
}
