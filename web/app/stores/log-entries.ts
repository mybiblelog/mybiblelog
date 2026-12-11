import { defineStore } from 'pinia';
import {
  deleteLogEntryRequest,
  fetchLogEntries,
  getBookIndexFromVerseId,
  hasLogEntriesOn,
  isBibleComplete,
  postLogEntry,
  patchLogEntry,
  runLogEntryMutationEffects,
  selectCurrentLogEntries,
  upsertById,
  type CreateLogEntryInput,
  type LogEntry,
  type LogEntryMutationEffects,
  type UpdateLogEntryInput,
} from '@mybiblelog/shared';
import { useAchievementsStore } from '~/stores/achievements';
import { useUserSettingsStore } from '~/stores/user-settings';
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

const mutationEffects = (options: { recomputeCounts: boolean }): LogEntryMutationEffects => ({
  onAchievement: (achievement) => {
    if (achievement.type === 'bible') {
      useAchievementsStore().showBibleCompleteAchievement();
    }
    else {
      useAchievementsStore().showBookCompleteAchievement(achievement.bookIndex);
    }
  },
  refreshSuggestions: refreshReadingSuggestions,
  recomputeCounts: options.recomputeCounts ? refreshDateVerseCounts : undefined,
});

export const useLogEntriesStore = defineStore('log-entries', {
  state: () => ({
    logEntries: [] as LogEntry[],
    isLoaded: false,
  }),
  getters: {
    currentLogEntries(state): LogEntry[] {
      return selectCurrentLogEntries(state.logEntries, useUserSettingsStore().settings.lookBackDate);
    },
    isBibleComplete(): boolean {
      return isBibleComplete(this.currentLogEntries, {
        includeDeuterocanonical: useUserSettingsStore().settings.includeDeuterocanonical,
      });
    },
    hasLogEntriesForToday(state): boolean {
      return hasLogEntriesOn(state.logEntries, dayjs().format('YYYY-MM-DD'));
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
      const { includeDeuterocanonical } = useUserSettingsStore().settings;

      const created = await postLogEntry(http, input);
      this.logEntries = [...this.logEntries, created];

      await runLogEntryMutationEffects(
        { bookIndex, before, after: this.currentLogEntries, includeDeuterocanonical },
        mutationEffects({ recomputeCounts: true }),
      );

      return created;
    },

    async updateLogEntry(input: UpdateLogEntryInput): Promise<LogEntry> {
      const http = useHttp();
      const before = this.currentLogEntries;
      const bookIndex = getBookIndexFromVerseId(input.startVerseId);
      const { includeDeuterocanonical } = useUserSettingsStore().settings;

      const updated = await patchLogEntry(http, input);

      this.logEntries = upsertById(this.logEntries, updated);

      await runLogEntryMutationEffects(
        { bookIndex, before, after: this.currentLogEntries, includeDeuterocanonical },
        mutationEffects({ recomputeCounts: true }),
      );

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

      const before = this.currentLogEntries;
      this.logEntries = this.logEntries.filter(le => le.id !== logEntryId);

      // Deletes can't complete a book, so no bookIndex: nothing to celebrate.
      await runLogEntryMutationEffects(
        {
          before,
          after: this.currentLogEntries,
          includeDeuterocanonical: useUserSettingsStore().settings.includeDeuterocanonical,
        },
        mutationEffects({ recomputeCounts: Boolean(date) }),
      );

      return true;
    },
  },
});
