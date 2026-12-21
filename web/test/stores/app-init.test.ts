import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useAppInitStore } from '~/stores/app-init';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { usePassageNotesStore } from '~/stores/passage-notes';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useReadingGoalsStore } from '~/stores/reading-goals';
import { useReadingPlansStore } from '~/stores/reading-plans';

beforeEach(() => setActivePinia(createPinia()));

describe('app-init store', () => {
  it('loads settings before kicking off log entries, passage note tags, reading goals and plans in parallel', async () => {
    const order: string[] = [];
    const logEntries = useLogEntriesStore();
    const userSettings = useUserSettingsStore();
    const passageNoteTags = usePassageNoteTagsStore();
    const readingGoals = useReadingGoalsStore();
    const readingPlans = useReadingPlansStore();
    vi.spyOn(userSettings, 'loadSettings').mockImplementation(async () => {
      order.push('settings:start');
      await Promise.resolve();
      order.push('settings:end');
    });
    vi.spyOn(logEntries, 'loadLogEntries').mockImplementation(() => {
      order.push('logEntries:start');
      return Promise.resolve([]);
    });
    vi.spyOn(passageNoteTags, 'loadPassageNoteTags').mockImplementation(() => {
      order.push('passageNoteTags:start');
      return Promise.resolve();
    });
    vi.spyOn(readingGoals, 'loadReadingGoals').mockImplementation(() => {
      order.push('readingGoals:start');
      return Promise.resolve();
    });
    vi.spyOn(readingPlans, 'loadEnrollments').mockImplementation(() => {
      order.push('readingPlans:start');
      return Promise.resolve();
    });

    await useAppInitStore().loadUserData();

    expect(userSettings.loadSettings).toHaveBeenCalledTimes(1);
    expect(logEntries.loadLogEntries).toHaveBeenCalledTimes(1);
    expect(passageNoteTags.loadPassageNoteTags).toHaveBeenCalledTimes(1);
    expect(readingGoals.loadReadingGoals).toHaveBeenCalledTimes(1);
    expect(readingPlans.loadEnrollments).toHaveBeenCalledTimes(1);
    // settings must fully resolve before the others start, since
    // loadPassageNoteTags reads the settings-derived sort order synchronously
    expect(order).toEqual(['settings:start', 'settings:end', 'logEntries:start', 'passageNoteTags:start', 'readingGoals:start', 'readingPlans:start']);
  });

  it('resetUserData clears every store holding per-user data', () => {
    const logEntries = useLogEntriesStore();
    const userSettings = useUserSettingsStore();
    const passageNoteTags = usePassageNoteTagsStore();
    const passageNotes = usePassageNotesStore();
    const dateVerseCounts = useDateVerseCountsStore();
    const readingGoals = useReadingGoalsStore();
    const readingPlans = useReadingPlansStore();

    logEntries.$patch({ logEntries: [{ id: 1 }] as never, isLoaded: true });
    userSettings.$patch({ isLoaded: true });
    userSettings.settings.lookBackDate = '2026-01-01';
    passageNoteTags.$patch({ passageNoteTags: [{ id: 1 }] as never, isLoaded: true });
    passageNotes.$patch({ passageNotes: [{ id: 1 }] as never, hasLoadedOnce: true });
    dateVerseCounts.$patch({ dateVerseCounts: { '2020-01-01': { total: 1, unique: 1 } } });
    readingGoals.$patch({ goals: [{ id: '1' }] as never, isLoaded: true });
    readingPlans.$patch({ enrollments: [{ id: '1' }] as never, isLoaded: true });

    useAppInitStore().resetUserData();

    expect(logEntries.logEntries).toEqual([]);
    expect(logEntries.isLoaded).toBe(false);
    expect(userSettings.isLoaded).toBe(false);
    expect(userSettings.settings.lookBackDate).toBe('');
    expect(passageNoteTags.passageNoteTags).toEqual([]);
    expect(passageNoteTags.isLoaded).toBe(false);
    expect(passageNotes.passageNotes).toEqual([]);
    expect(passageNotes.hasLoadedOnce).toBe(false);
    expect(dateVerseCounts.dateVerseCounts).toEqual({});
    expect(readingGoals.goals).toEqual([]);
    expect(readingGoals.isLoaded).toBe(false);
    expect(readingPlans.enrollments).toEqual([]);
    expect(readingPlans.isLoaded).toBe(false);
  });
});
