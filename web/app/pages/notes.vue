<template>
  <div class="content-column content-column--wide notes-page">
    <header class="page-header">
      <h2 class="mbl-title">
        {{ tc('nav.notes') }}
      </h2>
      <div class="mbl-button-group mbl-button-group--start">
        <NuxtLink class="mbl-button" :to="localePath('tags')">
          {{ t('tags') }}
          <caret-right-icon style="margin-left: 0.2rem;" />
        </NuxtLink>
        <button class="mbl-button mbl-button--primary" :disabled="!hydrated" @click="openNewNoteEditor">
          {{ t('new') }}
        </button>
      </div>
    </header>

    <div class="notes-page__mobile-query-button">
      <button class="mbl-button mbl-button--light mbl-button--sm notes-page__query-button" type="button" data-testid="notes-mobile-query-open" @click="openQueryManagerModal">
        {{ t('query_manager.open') }}
        <span v-if="hasAppliedViewOptions" class="notes-page__query-badge" aria-hidden="true" />
      </button>
      <button v-if="hasAppliedViewOptions" class="mbl-button mbl-button--light mbl-button--sm" type="button" data-testid="notes-query-reset" @click="resetViewOptions">
        {{ tc('actions.reset') }}
      </button>
    </div>

    <div class="notes-page__layout">
      <aside class="notes-page__sidebar">
        <div class="mbl-box notes-page__query-manager-box">
          <div v-if="hasAppliedViewOptions" class="notes-page__query-manager-actions">
            <button class="mbl-button mbl-button--light mbl-button--sm" type="button" data-testid="notes-query-reset-sidebar" @click="resetViewOptions">
              {{ tc('actions.reset') }}
            </button>
          </div>
          <passage-notes-query-manager
            :applied-query="passageNotesStore.query"
            :passage-note-tags="passageNoteTagsStore.passageNoteTags"
            @apply="applyQueryManager"
          />
        </div>
      </aside>

      <section class="notes-page__content">
        <template v-if="passageNotesStore.loading">
          <skeleton-loader variant="note" :count="loadingSkeletonCount" />
        </template>
        <template v-else-if="!passageNotesStore.passageNotes.length">
          <div class="mbl-empty-state">
            <div class="mbl-text-center">
              {{ tc('status.no_results') }}
            </div>
          </div>
        </template>
        <template v-else>
          <div class="notes-page__results-bar">
            <div class="notes-page__results-summary">
              {{ querySummary }}
            </div>

            <div v-if="pagerTotalPages > 1" class="notes-page__results-pager">
              <div class="mbl-field mbl-field--addons mbl-field--flush" role="group" :aria-label="tc('pagination.label')">
                <p class="mbl-control">
                  <button
                    class="mbl-button mbl-button--sm mbl-button--light"
                    type="button"
                    :disabled="pagerPage <= 1"
                    :aria-label="tc('pagination.prev')"
                    @click="onPageChanged(pagerPage - 1)"
                  >
                    <caret-left-icon width="10px" height="18px" fill="currentColor" />
                  </button>
                </p>

                <div class="mbl-control">
                  <div class="mbl-select mbl-select--sm">
                    <select
                      :value="pagerPage"
                      :aria-label="tc('pagination.page')"
                      @change="onPageChanged(Number(($event.target as HTMLSelectElement).value))"
                    >
                      <option v-for="p in pagerTotalPages" :key="p" :value="p">
                        {{ tc('pagination.page') }} {{ p }}
                      </option>
                    </select>
                  </div>
                </div>

                <p class="mbl-control">
                  <button
                    class="mbl-button mbl-button--sm mbl-button--light"
                    type="button"
                    :disabled="pagerPage >= pagerTotalPages"
                    :aria-label="tc('pagination.next')"
                    @click="onPageChanged(pagerPage + 1)"
                  >
                    <caret-right-icon width="10px" height="18px" fill="currentColor" />
                  </button>
                </p>
              </div>
            </div>
          </div>

          <passage-note
            v-for="note in passageNotesStore.passageNotes"
            :key="note.id"
            :note="note"
            :actions="actionsForNote(note)"
            :get-reading-url="getReadingUrl"
          />
        </template>
      </section>
    </div>

    <app-modal :open="showQueryManagerModal" :title="tc('view_options.title')" @close="closeQueryManagerModal">
      <template #content>
        <passage-notes-query-manager
          :applied-query="passageNotesStore.query"
          :passage-note-tags="passageNoteTagsStore.passageNoteTags"
          @apply="applyQueryManager"
          @cancel="closeQueryManagerModal"
        />
      </template>
    </app-modal>
  </div>
</template>

<script setup lang="ts">
import AppModal from '~/components/popups/AppModal.vue';
import PassageNote from '~/components/notes/PassageNote.vue';
import PassageNotesQueryManager from '~/components/notes/PassageNotesQueryManager.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import { usePassageNotesStore } from '~/stores/passage-notes';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';
import { defaultPassageNotesSort, type PassageNotesQuery, decodePassageNotesRouteQuery, encodePassageNotesQueryToRoute, buildResultsSummary } from '@mybiblelog/shared';
import type { PassageNote as PassageNoteRecord } from '~/stores/passage-notes';

definePageMeta({ middleware: ['auth'] });
const { t, i18n } = useTranslation('notes', { keyPrefix: 'notesPage' });
const { n } = i18n;
const { t: tc } = useTranslation('common');
const { t: tn } = useTranslation('notes');
useHead({ title: () => tc('nav.notes') });

const localePath = useLocalePath();
const hydrated = useHydrated();

const route = useRoute();
const router = useRouter();

const passageNotesStore = usePassageNotesStore();
const passageNoteTagsStore = usePassageNoteTagsStore();
const passageNoteEditorStore = usePassageNoteEditorStore();

// Roughly match the number of notes about to display without
// filling the page with placeholders
const loadingSkeletonCount = computed(() => {
  const limit = Number(passageNotesStore.query?.limit || 10);
  return Math.max(1, Math.min(limit, 5));
});

const pagerPage = computed(() => Number(passageNotesStore.pagination?.page || 1));
const pagerTotalPages = computed(() => Math.max(1, Number(passageNotesStore.pagination?.totalPages || 1)));

const querySummary = computed(() => {
  const pagination = passageNotesStore.pagination || {};
  const q = passageNotesStore.query || {};
  const limit = Number(pagination.limit || q.limit || 10);
  const noun = hasAppliedViewOptions.value ? 'results' : 'notes';

  const summary = buildResultsSummary({
    total: Number(pagination.size || 0),
    offset: (Number(pagination.page || 1) - 1) * limit,
    limit,
    pageLength: passageNotesStore.passageNotes?.length || 0,
  });

  if (summary.kind === 'none') {
    return t(`query_summary.none.${noun}`);
  }

  if (summary.kind === 'all') {
    return t(`query_summary.showing_all.${noun}`, { count: summary.total, total: n(summary.total, 'grouped') });
  }

  return t(`query_summary.showing_range.${noun}`, {
    count: summary.total,
    first: n(summary.first, 'grouped'),
    last: n(summary.last, 'grouped'),
    total: n(summary.total, 'grouped'),
  });
});

const showQueryManagerModal = ref(false);

const hasAppliedViewOptions = computed(() => {
  const q = passageNotesStore.query || {};
  const hasSearchText = Boolean(q.searchText && String(q.searchText).trim().length);
  const hasTagFilters = Array.isArray(q.filterTags) && q.filterTags.length > 0;
  const hasTagMatchingOverride = Boolean(q.filterTagMatching && q.filterTagMatching !== 'any');
  const hasPassageFilter = Boolean(q.filterPassageStartVerseId && q.filterPassageEndVerseId);
  const sortDefaults = defaultPassageNotesSort(hasPassageFilter);
  const hasSortOverride = (q.sortOn && q.sortOn !== sortDefaults.sortOn) || (q.sortDirection && q.sortDirection !== sortDefaults.sortDirection);
  const hasPageSizeOverride = Number(q.limit || 10) !== 10;
  return hasSearchText || hasTagFilters || hasTagMatchingOverride || hasPassageFilter || hasSortOverride || hasPageSizeOverride;
});

function openQueryManagerModal() {
  showQueryManagerModal.value = true;
}

function closeQueryManagerModal() {
  showQueryManagerModal.value = false;
}

async function resetViewOptions() {
  closeQueryManagerModal();
  await router.push({ path: '/notes', query: {} });
}

function getReadingUrl(bookIndex: number, chapterIndex: number) {
  return useUserSettingsStore().getReadingUrl(bookIndex, chapterIndex);
}

function actionsForNote(note: PassageNoteRecord) {
  return [
    { label: tc('actions.edit'), callback: () => openEditNoteEditor(note) },
    { label: tc('actions.delete'), callback: () => deleteNote(note.id) },
  ];
}

// The note editor itself is a global modal mounted in the default layout; pages
// just drive it through the store. When a passage filter is currently applied to
// the notes list, prefill the new note with that same passage instead of opening
// empty — mirrors the pattern used when adding a note from a specific passage
// elsewhere in the app (see today.vue/log.vue).
function openNewNoteEditor() {
  const q = passageNotesStore.query || {};
  const hasPassageFilter = Boolean(q.filterPassageStartVerseId && q.filterPassageEndVerseId);
  if (hasPassageFilter) {
    passageNoteEditorStore.openEditor({
      passages: [{ startVerseId: q.filterPassageStartVerseId, endVerseId: q.filterPassageEndVerseId }],
      content: '',
    });
    return;
  }
  passageNoteEditorStore.openEditor(null);
}

function openEditNoteEditor(note: PassageNoteRecord) {
  passageNoteEditorStore.openEditor(note as Parameters<typeof passageNoteEditorStore.openEditor>[0]);
}

async function deleteNote(id: string) {
  const confirmed = await useDialogStore().confirm({
    message: tn('delete_note.confirm'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  const success = await passageNotesStore.deletePassageNote(id);
  if (!success) {
    useToastStore().add({ type: 'error', text: tn('delete_note.failed') });
  }
}

function pushNotesQuery(nextQuery: Partial<PassageNotesQuery>, { replace = false } = {}) {
  const query = encodePassageNotesQueryToRoute(nextQuery);
  const nav = { path: '/notes', query };
  return replace ? router.replace(nav) : router.push(nav);
}

async function applyQueryManager(update: Partial<PassageNotesQuery>) {
  closeQueryManagerModal();
  await pushNotesQuery({ ...passageNotesStore.query, ...update, offset: 0 });
}

function onPageChanged(newPage: number) {
  const clampedPage = Math.min(Math.max(Number(newPage || 1), 1), pagerTotalPages.value);
  if (clampedPage === pagerPage.value) { return; }
  const limit = passageNotesStore.pagination?.limit || passageNotesStore.query?.limit || 10;
  const offset = (clampedPage - 1) * limit;
  pushNotesQuery({ ...passageNotesStore.query, offset, limit });
}

const lastAppliedKey = ref<string | null>(null);

watch(() => route.query, async (routeQuery) => {
  const decoded = decodePassageNotesRouteQuery(routeQuery);
  const key = JSON.stringify(decoded);
  if (key === lastAppliedKey.value) { return; }
  lastAppliedKey.value = key;
  await passageNotesStore.resetQuery(decoded);
}, { deep: true, immediate: true });

onMounted(() => {
  passageNoteTagsStore.loadPassageNoteTags();
});
</script>

<style scoped>
/* Layout comes from .content-column--wide; see assets/css/global.css */
.notes-page header.page-header {
  padding: 0;
}
.notes-page__layout { display: flex; flex-wrap: wrap; gap: var(--mbl-space-md); }

.notes-page__mobile-query-button {
  display: flex;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-md);
}
.notes-page__query-button { position: relative; }

.notes-page__query-badge {
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  margin-left: var(--mbl-space-xs);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-success-bright);
  vertical-align: middle;
}

.notes-page__query-manager-actions {
  display: flex;
  justify-content: flex-end;
  margin-bottom: var(--mbl-space-xs);
}

@mixin mbl-wide {
  .notes-page__mobile-query-button { display: none; }
}

.notes-page__sidebar {
  display: none;
  width: 280px;
  flex-shrink: 0;
}

@mixin mbl-wide {
  .notes-page__sidebar {
    display: block;
    position: sticky;
    top: calc(var(--header-height) + 1rem);
    align-self: flex-start;
  }
}
.notes-page__content { flex: 1; min-width: 0; }
.notes-page__query-manager-box { padding: var(--mbl-space-md); }

.notes-page__results-bar {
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
  .notes-page__results-bar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: var(--mbl-space-sm);
  }
}

.notes-page__results-summary {
  font-size: 0.95rem;
  color: var(--mbl-text-85);
  white-space: normal;
  word-break: break-word;
}

.notes-page__results-pager {
  display: flex;
  justify-content: flex-start;
}

@media (min-width: 600px) {
  .notes-page__results-pager {
    justify-content: flex-end;
  }
}
</style>
