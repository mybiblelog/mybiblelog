import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import * as Vue from 'vue';
import { Bible, type LogEntry } from '@mybiblelog/shared';
import { useAchievementsStore } from '~/stores/achievements';
import { useLogEntriesStore } from '~/stores/log-entries';

beforeEach(() => setActivePinia(createPinia()));

const OBADIAH = 31;
const entry = (endVerse: number): LogEntry => ({
  id: 'a',
  date: '2026-01-01',
  startVerseId: Bible.makeVerseId(OBADIAH, 1, 1),
  endVerseId: Bible.makeVerseId(OBADIAH, 1, endVerse),
});

describe('log-entries store', () => {
  it('celebrates a book completed by editing an existing entry', async () => {
    const updated = entry(21);
    vi.stubGlobal('useNuxtApp', () => ({
      $http: { patch: vi.fn().mockResolvedValue({ data: updated }) },
      $i18n: { locale: Vue.ref('en'), t: (key: string) => key },
    }));
    const store = useLogEntriesStore();
    store.logEntries = [entry(10)];
    const showBookComplete = vi.spyOn(useAchievementsStore(), 'showBookCompleteAchievement');

    await store.updateLogEntry(updated);

    expect(showBookComplete).toHaveBeenCalledWith(OBADIAH);
    expect(store.logEntries).toEqual([updated]);
  });
});
