import { defineStore } from 'pinia';
import dayjs from 'dayjs';
import { computeDateVerseCounts } from '@mybiblelog/shared';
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

        const logEntries = logEntriesStore.logEntries;
        let startDate: string | undefined;
        for (const entry of logEntries) {
          if (startDate === undefined || entry.date < startDate) { startDate = entry.date; }
        }

        const trackerStartDate = useUserSettingsStore().settings.lookBackDate;
        this.dateVerseCounts = startDate
          ? computeDateVerseCounts(logEntries, startDate, dayjs().format('YYYY-MM-DD'), trackerStartDate)
          : {};
      }
      finally {
        this.jobs -= 1;
      }
    },
  },
});
