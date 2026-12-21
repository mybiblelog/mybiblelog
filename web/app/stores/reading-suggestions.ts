import { defineStore } from 'pinia';
import dayjs from 'dayjs';
import { getReadingSuggestions, type ReadingSuggestion } from '@mybiblelog/shared';
import { useLogEntriesStore } from '~/stores/log-entries';

export type ReadingSuggestionsState = {
  /**
   * Structured suggestions; display text is built where an i18n context
   * exists (`useDailyReadingProgress`), so the store needs none.
   */
  passages: ReadingSuggestion[];
};

export const useReadingSuggestionsStore = defineStore('reading-suggestions', {
  state: (): ReadingSuggestionsState => ({
    passages: [],
  }),
  actions: {
    refreshReadingSuggestions(): void {
      const logEntries = useLogEntriesStore().currentLogEntries;
      this.passages = getReadingSuggestions(logEntries, dayjs().format('YYYY-MM-DD'));
    },
  },
});
