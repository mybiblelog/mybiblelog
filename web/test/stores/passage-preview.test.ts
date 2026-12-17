import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import type { PassageNote } from '@mybiblelog/shared';
import { usePassagePreviewStore } from '~/stores/passage-preview';

beforeEach(() => setActivePinia(createPinia()));

const note = {
  id: 'n1',
  content: 'Lifted up',
  passages: [
    { startVerseId: 143003014, endVerseId: 143003015 },
    { startVerseId: 104021008, endVerseId: 104021009 },
  ],
  tags: [],
} as unknown as PassageNote;

describe('passage-preview store', () => {
  it('starts closed with no note', () => {
    const store = usePassagePreviewStore();
    expect(store.open).toBe(false);
    expect(store.note).toBeNull();
  });

  it('opens a note at the clicked passage', () => {
    const store = usePassagePreviewStore();
    store.openNote(note, 1);
    expect(store.open).toBe(true);
    expect(store.note).toEqual(note);
    expect(store.activePassageIndex).toBe(1);
  });

  it('defaults to the first passage', () => {
    const store = usePassagePreviewStore();
    store.openNote(note);
    expect(store.activePassageIndex).toBe(0);
  });
});
