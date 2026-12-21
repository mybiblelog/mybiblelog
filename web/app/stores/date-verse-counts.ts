import { defineStore } from 'pinia';
import dayjs from 'dayjs';
import { recomputeDateVerseCounts } from '@mybiblelog/shared';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';

export type DateVerseCounts = { total: number; unique: number };
export type DateVerseCountsMap = Record<string, DateVerseCounts>;

const emptyCounts: DateVerseCounts = { total: 0, unique: 0 };

export const useDateVerseCountsStore = defineStore('date-verse-counts', {
  state: () => ({
    jobs: 0,
    dateVerseCounts: {} as DateVerseCountsMap,
  }),
  getters: {
    busy: state => state.jobs > 0,
    getDateVerseCounts: state => (date: string): DateVerseCounts => {
      return state.dateVerseCounts[date] || emptyCounts;
    },
    getAllDateVerseCounts: state => state.dateVerseCounts,
  },
  actions: {
    cacheDateVerseCounts(): void {
      this.jobs += 1;
      try {
        const logEntriesStore = useLogEntriesStore();

        if (!logEntriesStore.isLoaded) { return; }

        this.dateVerseCounts = recomputeDateVerseCounts(
          logEntriesStore.logEntries,
          dayjs().format('YYYY-MM-DD'),
          useUserSettingsStore().settings.lookBackDate,
        );
      }
      finally {
        this.jobs -= 1;
      }
    },
  },
});
