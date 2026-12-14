import type { Ref } from 'vue';
import {
  offsetForLogEntryPage,
  paginateLogEntriesByDay,
  type LogEntriesQuery,
  type PageableLogEntry,
} from '@mybiblelog/shared';

/**
 * Reactive wrapper around the shared `paginateLogEntriesByDay`: filters,
 * sorts, and day-aligned-paginates log entries for the log page.
 */
export function useLogEntriesPaging<E extends PageableLogEntry>(
  query: Ref<Partial<LogEntriesQuery>>,
  entries: Ref<E[]>,
) {
  const result = computed(() => paginateLogEntriesByDay(entries.value, query.value));

  return {
    resultsSize: computed(() => result.value.resultsSize),
    effectiveLimit: computed(() => result.value.limit),
    effectiveOffset: computed(() => result.value.effectiveOffset),
    page: computed(() => result.value.page),
    totalPages: computed(() => result.value.totalPages),
    pagedEntries: computed(() => result.value.pagedEntries),
    pagedEntryGroups: computed(() => result.value.groups),
    offsetForPage: (pageNumber: number) => offsetForLogEntryPage(result.value.pageStarts, pageNumber),
  };
}
