import { defineStore } from 'pinia';
import {
  Bible,
  deleteLogEntryRequest,
  evaluateAchievement,
  fetchLogEntries,
  getBookIndexFromVerseId,
  isBibleComplete,
  postLogEntry,
  patchLogEntry,
  type CreateLogEntryInput,
  type LogEntry,
  type UpdateLogEntryInput,
} from '@mybiblelog/shared';
import { useAchievementsStore } from '~/stores/achievements';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useAnalytics } from '~/composables/useAnalytics';
import dayjs from 'dayjs';

export type { CreateLogEntryInput, LogEntry, UpdateLogEntryInput };

const refreshDateVerseCounts = async (): Promise<void> => {
  const { useDateVerseCountsStore } = await import('~/stores/date-verse-counts');
  useDateVerseCountsStore().cacheDateVerseCounts();
};

const refreshReadingSuggestions = async (): Promise<void> => {
  const { useReadingSuggestionsStore } = await import('~/stores/reading-suggestions');
  useReadingSuggestionsStore().refreshReadingSuggestions();
};

const applyAchievement = (
  bookIndex: number,
  before: LogEntry[],
  after: LogEntry[],
): void => {
  const achievement = evaluateAchievement(bookIndex, before, after, {
    includeDeuterocanonical: useUserSettingsStore().settings.includeDeuterocanonical,
  });
  if (achievement?.type === 'bible') {
    useAchievementsStore().showBibleCompleteAchievement();
  }
  else if (achievement?.type === 'book') {
    useAchievementsStore().showBookCompleteAchievement(achievement.bookIndex);
  }
};

export const useLogEntriesStore = defineStore('log-entries', {
  state: () => ({
    logEntries: [] as LogEntry[],
    isLoaded: false,
  }),
  getters: {
    currentLogEntries(state): LogEntry[] {
      const lookBackDate = useUserSettingsStore().settings.lookBackDate;
      if (!lookBackDate) {
        return state.logEntries;
      }
      return state.logEntries.filter(logEntry => logEntry.date >= lookBackDate);
    },
    isBibleComplete(): boolean {
      return isBibleComplete(this.currentLogEntries, {
        includeDeuterocanonical: useUserSettingsStore().settings.includeDeuterocanonical,
      });
    },
    hasLogEntriesForToday(state): boolean {
      const today = dayjs().format('YYYY-MM-DD');
      return state.logEntries.some(entry => entry.date === today);
    },
  },
  actions: {
    async loadLogEntries(): Promise<LogEntry[]> {
      if (this.isLoaded) { return this.logEntries; }
      const http = useHttp();
      this.logEntries = await fetchLogEntries(http);
      this.isLoaded = true;
      return this.logEntries;
    },

    async createLogEntry(input: CreateLogEntryInput): Promise<LogEntry> {
      const http = useHttp();
      const before = this.currentLogEntries;
      const bookIndex = getBookIndexFromVerseId(input.startVerseId);
      // Only trustworthy once the full list has loaded.
      const isFirst = this.isLoaded && this.logEntries.length === 0;

      const created = await postLogEntry(http, input);
      this.logEntries.push(created);

      useAnalytics().track('log_entry_created', {
        verse_count: Bible.countRangeVerses(created.startVerseId, created.endVerseId),
        is_first: isFirst,
      });

      applyAchievement(bookIndex, before, this.currentLogEntries);

      await refreshReadingSuggestions();
      refreshDateVerseCounts();

      return created;
    },

    async updateLogEntry(input: UpdateLogEntryInput): Promise<LogEntry> {
      const http = useHttp();
      const before = this.currentLogEntries;
      const bookIndex = getBookIndexFromVerseId(input.startVerseId);

      const updated = await patchLogEntry(http, input);

      // Replace rather than mutate: `before` holds the same entry objects, and
      // mutating one would hide the change from the achievement check.
      this.logEntries = this.logEntries.some(le => le.id === updated.id)
        ? this.logEntries.map(le => (le.id === updated.id ? updated : le))
        : [...this.logEntries, updated];

      applyAchievement(bookIndex, before, this.currentLogEntries);

      await refreshReadingSuggestions();
      refreshDateVerseCounts();

      return updated;
    },

    async deleteLogEntry(logEntryId: number | string): Promise<boolean> {
      const http = useHttp();
      const logEntry = this.logEntries.find(le => le.id === logEntryId);
      const date = logEntry?.date;

      const deleted = await deleteLogEntryRequest(http, logEntryId);
      if (!deleted) {
        return false;
      }

      this.logEntries = this.logEntries.filter(le => le.id !== logEntryId);
      useAnalytics().track('log_entry_deleted', {});

      await refreshReadingSuggestions();
      if (date) {
        refreshDateVerseCounts();
      }

      return true;
    },
  },
});
