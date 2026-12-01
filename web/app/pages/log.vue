<template>
  <main>
    <div class="content-column content-column--wide log-page" :style="pageCssVars">
      <header class="page-header">
        <h2 class="mbl-title">
          {{ t('log') }}
        </h2>
        <div class="mbl-button-group mbl-button-group--start">
          <button class="mbl-button mbl-button--primary" type="button" @click="openAddEntryForm">
            {{ t('add_entry') }}
          </button>
        </div>
      </header>

      <div class="log-page__mobile-query-button">
        <button class="mbl-button mbl-button--light mbl-button--sm log-page__query-button" type="button" @click="openQueryManagerModal">
          {{ t('query_manager.open') }}
          <span v-if="hasAppliedViewOptions" class="log-page__query-badge" aria-hidden="true" />
        </button>
        <button v-if="hasAppliedViewOptions" class="mbl-button mbl-button--light mbl-button--sm" type="button" @click="resetViewOptions">
          {{ t('query_manager.reset_button') }}
        </button>
      </div>

      <div class="log-page__layout">
        <aside class="log-page__sidebar">
          <div class="mbl-box log-page__query-manager-box">
            <div class="log-page__query-manager-actions">
              <button v-if="hasAppliedViewOptions" class="mbl-button mbl-button--light mbl-button--sm" type="button" @click="resetViewOptions">
                {{ t('query_manager.reset') }}
              </button>
            </div>
            <log-entries-query-manager
              ref="sidebarQueryManagerRef"
              :applied-query="query"
              @apply="applyQueryManager"
            />
          </div>
        </aside>

        <section class="log-page__content">
          <div>
            <template v-if="loading">
              <skeleton-loader :count="5" />
            </template>
            <template v-else-if="!pagedLogEntries.length">
              <div class="mbl-empty-state">
                <div class="mbl-text-center">
                  {{ t('results.no_results') }}
                </div>
              </div>
            </template>
            <template v-else>
              <div ref="resultsBarRef" class="log-page__results-bar">
                <div class="log-page__results-summary">
                  {{ querySummary }}
                </div>

                <div v-if="pagerTotalPages > 1" class="log-page__results-pager">
                  <div class="mbl-field mbl-field--addons mbl-field--flush" role="group" :aria-label="t('pagination.label')">
                    <p class="mbl-control">
                      <button
                        class="mbl-button mbl-button--sm mbl-button--light"
                        type="button"
                        :disabled="pagerPage <= 1"
                        :aria-label="t('pagination.prev')"
                        @click="onPageChanged(pagerPage - 1)"
                      >
                        <caret-left-icon width="10px" height="18px" fill="currentColor" />
                      </button>
                    </p>
                    <div class="mbl-control">
                      <div class="mbl-select mbl-select--sm">
                        <select
                          :value="pagerPage"
                          :aria-label="t('pagination.page')"
                          @change="onPageChanged(Number(($event.target as HTMLSelectElement).value))"
                        >
                          <option v-for="p in pagerTotalPages" :key="p" :value="p">
                            {{ t('pagination.page') }} {{ p }}
                          </option>
                        </select>
                      </div>
                    </div>
                    <p class="mbl-control">
                      <button
                        class="mbl-button mbl-button--sm mbl-button--light"
                        type="button"
                        :disabled="pagerPage >= pagerTotalPages"
                        :aria-label="t('pagination.next')"
                        @click="onPageChanged(pagerPage + 1)"
                      >
                        <caret-right-icon width="10px" height="18px" fill="currentColor" />
                      </button>
                    </p>
                  </div>
                </div>
              </div>

              <div class="log-page__entries" role="list" data-testid="log-entries">
                <ClientOnly>
                  <div
                    v-for="group of pagedLogEntryGroups"
                    :key="'group-' + group.date"
                    class="log-page__date-group"
                    role="group"
                  >
                    <div class="log-page__date-heading" role="heading" aria-level="3" data-testid="log-date-heading">
                      {{ formatDisplayDate(group.date) }}
                    </div>
                    <log-entry
                      v-for="entry of group.entries"
                      :key="entry.id"
                      role="listitem"
                      :passage="entry"
                      :actions="actionsForLogEntry(entry)"
                    />
                  </div>
                </ClientOnly>
              </div>
            </template>
          </div>
        </section>
      </div>

      <app-modal :open="showQueryManagerModal" :title="t('query_manager.title')" @close="closeQueryManagerModal">
        <template #content>
          <log-entries-query-manager
            :applied-query="query"
            @apply="applyQueryManager"
            @cancel="closeQueryManagerModal"
          />
        </template>
      </app-modal>
    </div>
  </main>
</template>

<script setup lang="ts">
import { displayDate as sharedDisplayDate } from '@mybiblelog/shared';
import { decodeLogEntriesRouteQuery, encodeLogEntriesQueryToRoute, defaultLogEntriesQuery } from '~/helpers/log-entries-route-query';
import { buildResultsSummary } from '~/helpers/results-summary';
import type { LogEntriesQuery } from '~/helpers/log-entries-route-query';
import LogEntry from '~/components/log/LogEntry.vue';
import LogEntriesQueryManager from '~/components/log/LogEntriesQueryManager.vue';
import AppModal from '~/components/popups/AppModal.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useAppInitStore } from '~/stores/app-init';

definePageMeta({ middleware: ['auth'] });

const { t, n, locale } = useComponentI18n('pages/log');
const localePath = useLocalePath();
const route = useRoute();
const router = useRouter();

useHead({ title: () => t('log') });

const logEntriesStore = useLogEntriesStore();
const logEntryEditorStore = useLogEntryEditorStore();

const loading = ref(true);
const showQueryManagerModal = ref(false);
const lastAppliedLogRouteQueryKey = ref<string | null>(null);
const query = ref<LogEntriesQuery>(defaultLogEntriesQuery());
const resultsBarRef = ref<HTMLElement | null>(null);
const sidebarQueryManagerRef = ref<{ confirmAndReset: () => Promise<void> } | null>(null);

const resultsBarHeightPx = useElementHeight(resultsBarRef);

const {
  resultsSize,
  effectiveLimit,
  effectiveOffset,
  page: pagerPage,
  totalPages: pagerTotalPages,
  pagedEntries: pagedLogEntries,
  pagedEntryGroups: pagedLogEntryGroups,
  offsetForPage,
} = useLogEntriesPaging(query, computed(() => logEntriesStore.logEntries));

const { actionsForLogEntry } = useLogEntryActions(t, {
  continueReading: false,
  deleteMessageKeys: {
    confirm: 'messaging.are_you_sure_delete_entry',
    failed: 'messaging.log_entry_could_not_be_deleted',
  },
});

const hasAppliedFilters = computed(() => {
  const q = query.value;
  return !!(q.startDate || q.endDate || (q.filterPassageStartVerseId && q.filterPassageEndVerseId));
});

const hasAppliedViewOptions = computed(() => {
  const q = query.value;
  const hasSortOverride = q.sortDirection && q.sortDirection !== 'descending';
  const hasPageSizeOverride = Number(q.limit || 10) !== 10;
  return hasAppliedFilters.value || hasSortOverride || hasPageSizeOverride;
});

const pageCssVars = computed(() => ({
  '--logResultsBarHeight': `${resultsBarHeightPx.value}px`,
}));

const querySummary = computed(() => {
  const noun = hasAppliedFilters.value ? 'results' : 'entries';
  const summary = buildResultsSummary({
    total: resultsSize.value,
    offset: effectiveOffset.value,
    limit: effectiveLimit.value,
    pageLength: pagedLogEntries.value.length,
  });

  if (summary.kind === 'none') {
    return t(`query_summary.none.${noun}`);
  }

  if (summary.kind === 'all') {
    return t(`query_summary.showing_all.${noun}`, { n: summary.total, total: n(summary.total, 'grouped') });
  }

  return t(`query_summary.showing_range.${noun}`, {
    n: summary.total,
    first: n(summary.first, 'grouped'),
    last: n(summary.last, 'grouped'),
    total: n(summary.total, 'grouped'),
  });
});

function formatDisplayDate(date: string): string {
  return sharedDisplayDate(date, locale.value);
}

async function loadPageData() {
  try {
    await useAppInitStore().loadUserData();
  }
  finally {
    loading.value = false;
  }
}

function pushLogQuery(nextQuery: Partial<LogEntriesQuery>, { replace = false } = {}) {
  const nav = { path: localePath('log'), query: encodeLogEntriesQueryToRoute(nextQuery) };
  return replace ? router.replace(nav) : router.push(nav);
}

function openQueryManagerModal() { showQueryManagerModal.value = true; }
function closeQueryManagerModal() { showQueryManagerModal.value = false; }

function resetViewOptions() {
  if (!hasAppliedViewOptions.value) { return; }
  sidebarQueryManagerRef.value?.confirmAndReset();
}

async function applyQueryManager(update: Partial<LogEntriesQuery>) {
  await pushLogQuery({ ...query.value, ...update, offset: 0 });
  closeQueryManagerModal();
}

function onPageChanged(newPage: number) {
  const offset = offsetForPage(newPage);
  if (offset === effectiveOffset.value) { return; }
  pushLogQuery({ ...query.value, offset, limit: effectiveLimit.value });
}

function openAddEntryForm() {
  logEntryEditorStore.openEditor({ empty: true });
}

watch(() => route.query, async (routeQuery) => {
  const decoded = decodeLogEntriesRouteQuery(routeQuery);
  const key = JSON.stringify(decoded);
  if (key === lastAppliedLogRouteQueryKey.value) { return; }
  lastAppliedLogRouteQueryKey.value = key;

  query.value = decoded;

  if (!loading.value) { return; }
  await loadPageData();
}, { deep: true, immediate: true });

watch(effectiveOffset, (nextOffset) => {
  if (Number(query.value.offset || 0) === nextOffset) { return; }
  pushLogQuery({ ...query.value, offset: nextOffset }, { replace: true });
});

watch(pagerPage, () => {
  if (!import.meta.client) { return; }
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

onMounted(async () => {
  if (loading.value) {
    await loadPageData();
  }
});
</script>
<style scoped>
/* Layout comes from .content-column--wide; see assets/css/global.css */
.log-page header.page-header {
  padding: 0;
}

.log-page__mobile-query-button {
  margin-bottom: var(--mbl-space-md);
  display: flex;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
}

@mixin mbl-wide {
  .log-page__mobile-query-button { display: none; }
}

.log-page__query-button { position: relative; }

.log-page__query-badge {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-left: var(--mbl-space-xs);
  border-radius: var(--mbl-radius-pill);
  background: var(--primary-color);
  vertical-align: middle;
}

.log-page__layout {
  display: flex;
  flex-wrap: wrap;
}

.log-page__layout:last-child { margin-bottom: calc(-1 * var(--mbl-space-sm)); }
.log-page__layout:not(:last-child) { margin-bottom: var(--mbl-space-sm); }

.log-page__layout > * {
  display: block;
  flex: 1 1 0;
}

.log-page__layout > *:first-child {
  flex: none;
  width: 100%;
}

@mixin mbl-wide {
  .log-page__layout > *:first-child { width: 33.3333%; }
}

.log-page__sidebar { display: none; }

@mixin mbl-wide {
  .log-page__sidebar {
    display: block;
    position: sticky;
    top: calc(var(--header-height) + 1rem);
    align-self: flex-start;
  }
}

@mixin mbl-wide {
  .log-page__content { padding-left: var(--mbl-space-md); }
}

.log-page__query-manager-box { padding: var(--mbl-space-sm) var(--mbl-space-md) var(--mbl-space-md); }

.log-page__query-manager-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: var(--mbl-space-sm);
}

.log-page__query-manager-actions:empty {
  display: none;
  margin-bottom: 0;
}

.log-page__results-bar {
  position: sticky;
  top: calc(var(--header-height) + 0.5rem - 1px);
  z-index: 10;
  background: var(--mbl-app-canvas-bg);
  padding: var(--mbl-space-xs) var(--mbl-space-md);
  margin-left: calc(-1 * var(--mbl-space-xs));
  margin-right: calc(-1 * var(--mbl-space-xs));
  border-bottom: 1px solid var(--mbl-border-soft);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--mbl-space-2xs);
}

@media (min-width: 600px) {
  .log-page__results-bar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: var(--mbl-space-sm);
  }
}

.log-page__results-summary {
  font-size: 0.95rem;
  color: var(--mbl-text-85);
  white-space: normal;
  word-break: break-word;
}

.log-page__results-pager {
  display: flex;
  justify-content: flex-start;
}

@media (min-width: 600px) {
  .log-page__results-pager { justify-content: flex-end; }
}

.log-page__date-heading {
  position: sticky;
  top: calc(var(--header-height) + 0.5rem + var(--logResultsBarHeight, 0px) - 2px);
  z-index: 9;
  background: var(--mbl-app-canvas-bg);
  border-bottom: 1px solid var(--mbl-border-soft);
  padding: var(--mbl-space-xs);
  margin: var(--mbl-space-sm) calc(-1 * var(--mbl-space-xs)) var(--mbl-space-2xs);
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--mbl-text-90);
}
</style>
