import { describe, it, expect, vi } from 'vitest';
import Bible from '../bible/index.js';
import { runLogEntryMutationEffects } from './mutation-effects.js';

// Obadiah (book 31) has a single chapter.
const obadiah = { startVerseId: Bible.makeVerseId(31, 1, 1), endVerseId: Bible.getLastBookChapterVerseId(31, 1) };

describe('runLogEntryMutationEffects', () => {
  it('celebrates a book completion synchronously, then refreshes suggestions before counts', async () => {
    const order: string[] = [];
    const onAchievement = vi.fn(() => { order.push('achievement'); });
    const promise = runLogEntryMutationEffects(
      { bookIndex: 31, before: [], after: [obadiah], includeDeuterocanonical: false },
      {
        onAchievement,
        refreshSuggestions: async () => { order.push('suggestions'); },
        recomputeCounts: () => { order.push('counts'); },
      },
    );
    expect(onAchievement).toHaveBeenCalledWith({ type: 'book', bookIndex: 31 });
    await promise;
    expect(order).toEqual(['achievement', 'suggestions', 'counts']);
  });

  it('does not celebrate when nothing new is complete', async () => {
    const onAchievement = vi.fn();
    await runLogEntryMutationEffects(
      { bookIndex: 31, before: [obadiah], after: [obadiah], includeDeuterocanonical: false },
      { onAchievement },
    );
    expect(onAchievement).not.toHaveBeenCalled();
  });

  it('skips achievement evaluation without a book (deletes)', async () => {
    const onAchievement = vi.fn();
    const recomputeCounts = vi.fn();
    await runLogEntryMutationEffects(
      { before: [], after: [obadiah], includeDeuterocanonical: false },
      { onAchievement, recomputeCounts },
    );
    expect(onAchievement).not.toHaveBeenCalled();
    expect(recomputeCounts).toHaveBeenCalled();
  });
});
