<template>
  <form class="passage-notes-query-manager" novalidate @submit.prevent="onSubmit">
    <div class="mbl-field">
      <label class="mbl-label">{{ t('search_text') }}</label>
      <div class="mbl-control">
        <input
          v-model.trim="draft.searchText"
          class="mbl-input"
          type="text"
          data-testid="notes-query-search"
          :placeholder="t('search_placeholder')"
          @keydown.enter.prevent="onSubmit"
        >
      </div>
    </div>

    <hr class="passage-notes-query-manager__divider">

    <div class="mbl-field">
      <label class="mbl-label">{{ t('tag_filters') }}</label>
      <div v-if="hasSelectedTags" class="passage-notes-query-manager__selected-tags">
        <span
          v-for="tag in selectedTags"
          :key="tag.id"
          class="passage-notes-query-manager__selected-tag"
          :style="{ '--tag-color': tag.color }"
        >
          {{ tag.label }}
        </span>
      </div>
      <div class="passage-notes-query-manager__tag-actions">
        <button class="mbl-button mbl-button--light" type="button" data-testid="notes-query-choose-tags" @click="openTagFilterModal">
          {{ t('tag_select.choose') }}
        </button>
        <button
          v-if="hasSelectedTags"
          class="mbl-button mbl-button--light"
          type="button"
          @click="clearTagSelection"
        >
          {{ t('tag_select.clear') }}
        </button>
      </div>
    </div>

    <div v-if="!hasSelectedTags" class="mbl-field">
      <div class="mbl-control">
        <label class="mbl-checkbox">
          <input v-model="onlyUntaggedNotes" type="checkbox" data-testid="notes-query-only-untagged">
          {{ t('tag_only_untagged') }}
        </label>
      </div>
    </div>

    <div v-if="hasSelectedTags" class="mbl-field">
      <label class="mbl-label">{{ t('tag_match') }}</label>
      <div class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draft.filterTagMatching" type="radio" value="any" data-testid="notes-query-tag-match-any">
          {{ t('tag_match_any') }}
        </label>
      </div>
      <div class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draft.filterTagMatching" type="radio" value="all" data-testid="notes-query-tag-match-all">
          {{ t('tag_match_all') }}
        </label>
      </div>
      <div class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draft.filterTagMatching" type="radio" value="exact" data-testid="notes-query-tag-match-exact">
          {{ t('tag_match_exact') }}
        </label>
      </div>
    </div>

    <hr class="passage-notes-query-manager__divider">

    <div class="mbl-field">
      <label class="mbl-label">{{ tc('view_options.filter_by_passage') }}</label>
      <verse-input v-model="passageRangeModel" :multi-verse="true" input-test-id="notes-query-passage" @enter="onSubmit" />
    </div>

    <div v-if="hasSelectedPassage" class="mbl-field">
      <label class="mbl-label">{{ t('passage_match') }}</label>
      <div class="mbl-control">
        <label class="mbl-radio passage-notes-query-manager__radio-option">
          <input v-model="draft.filterPassageMatching" type="radio" value="inclusive" data-testid="notes-query-passage-match-inclusive">
          <span class="passage-notes-query-manager__radio-title">{{ t('passage_match_inclusive') }}</span>
          <span class="passage-notes-query-manager__radio-help">{{ t('passage_match_inclusive_description') }}</span>
        </label>
      </div>
      <div class="mbl-control">
        <label class="mbl-radio passage-notes-query-manager__radio-option">
          <input v-model="draft.filterPassageMatching" type="radio" value="exclusive" data-testid="notes-query-passage-match-exclusive">
          <span class="passage-notes-query-manager__radio-title">{{ t('passage_match_exclusive') }}</span>
          <span class="passage-notes-query-manager__radio-help">{{ t('passage_match_exclusive_description') }}</span>
        </label>
      </div>
    </div>

    <hr class="passage-notes-query-manager__divider">

    <div class="mbl-field">
      <label class="mbl-label">{{ tc('sort.label') }}</label>
      <div v-if="hasSelectedPassage" class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draftSort" type="radio" value="passage:ascending" data-testid="notes-query-sort-passage">
          {{ t('sort_passage_order') }}
        </label>
      </div>
      <div class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draftSort" type="radio" value="createdAt:descending" data-testid="notes-query-sort-newest">
          {{ tc('sort.newest_first') }}
        </label>
      </div>
      <div class="mbl-control">
        <label class="mbl-radio">
          <input v-model="draftSort" type="radio" value="createdAt:ascending" data-testid="notes-query-sort-oldest">
          {{ tc('sort.oldest_first') }}
        </label>
      </div>
    </div>

    <hr class="passage-notes-query-manager__divider">

    <div class="mbl-field">
      <label class="mbl-label">{{ tc('view_options.page_size') }}</label>
      <div class="mbl-control">
        <div class="mbl-select">
          <select :value="draft.limit" data-testid="notes-query-page-size" @change="setDraft({ limit: Number(($event.target as HTMLSelectElement).value) })">
            <option :value="10">
              10
            </option>
            <option :value="20">
              20
            </option>
            <option :value="50">
              50
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="passage-notes-query-manager__actions">
      <button class="mbl-button mbl-button--primary" type="button" data-testid="notes-query-apply" :disabled="!isDirty" @click="applyDraft">
        {{ tc('actions.apply') }}
      </button>
      <button class="mbl-button mbl-button--light" type="button" data-testid="notes-query-cancel" :disabled="!isDirty" @click="cancelDraft">
        {{ tc('actions.cancel') }}
      </button>
    </div>

    <app-modal :open="showTagFilterModal" :title="t('tag_select.choose')" @close="closeTagFilterModal">
      <template #content>
        <passage-note-tag-selector
          :passage-note-tags="allTags"
          :selected-tag-ids="draft.filterTags"
          @change="onTagIdsChange"
        />
      </template>
      <template #footer>
        <button class="mbl-button mbl-button--primary" @click="closeTagFilterModal">
          {{ tc('actions.done') }}
        </button>
      </template>
    </app-modal>
  </form>
</template>

<script setup lang="ts">
import AppModal from '~/components/popups/AppModal.vue';
import PassageNoteTagSelector from '~/components/forms/PassageNoteTagSelector.vue';
import VerseInput from '~/components/forms/VerseInput.vue';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { defaultPassageNotesSort, type PassageNotesQuery, type PassageNotesSortDirection, type PassageNotesSortOn } from '@mybiblelog/shared';

type DraftPassageRange = { startVerseId: number; endVerseId: number };

type ManagedQuery = Pick<
  PassageNotesQuery,
  | 'limit'
  | 'sortOn'
  | 'sortDirection'
  | 'filterTags'
  | 'filterTagMatching'
  | 'searchText'
  | 'filterPassageStartVerseId'
  | 'filterPassageEndVerseId'
  | 'filterPassageMatching'
>;

const props = defineProps<{
  appliedQuery: Partial<PassageNotesQuery>;
  passageNoteTags?: Array<{ id: string; label?: string; color?: string }>;
}>();

const emit = defineEmits<{ apply: [query: ManagedQuery]; cancel: [] }>();

const { t } = useTranslation('notes', { keyPrefix: 'passageNotesQueryManager' });
const { t: tc } = useTranslation('common');
const passageNoteTagsStore = usePassageNoteTagsStore();

const allTags = computed(() => props.passageNoteTags ?? passageNoteTagsStore.passageNoteTags ?? []);

const DEFAULT_DRAFT: ManagedQuery = {
  limit: 10,
  sortOn: 'createdAt',
  sortDirection: 'descending',
  filterTags: [],
  filterTagMatching: 'any',
  searchText: '',
  filterPassageStartVerseId: 0,
  filterPassageEndVerseId: 0,
  filterPassageMatching: 'inclusive',
};

function pickManagedQuery(query?: Partial<PassageNotesQuery> | null): ManagedQuery {
  const q = query || {};
  return {
    limit: q.limit ?? DEFAULT_DRAFT.limit,
    sortOn: q.sortOn ?? DEFAULT_DRAFT.sortOn,
    sortDirection: q.sortDirection ?? DEFAULT_DRAFT.sortDirection,
    filterTags: Array.isArray(q.filterTags) ? [...q.filterTags] : [...DEFAULT_DRAFT.filterTags],
    filterTagMatching: q.filterTagMatching ?? DEFAULT_DRAFT.filterTagMatching,
    searchText: q.searchText ?? DEFAULT_DRAFT.searchText,
    filterPassageStartVerseId: q.filterPassageStartVerseId ?? DEFAULT_DRAFT.filterPassageStartVerseId,
    filterPassageEndVerseId: q.filterPassageEndVerseId ?? DEFAULT_DRAFT.filterPassageEndVerseId,
    filterPassageMatching: q.filterPassageMatching ?? DEFAULT_DRAFT.filterPassageMatching,
  };
}

const { draft, isDirty, applyDraft, cancelDraft, setDraft } = useDraftQuery<ManagedQuery>(
  () => props.appliedQuery,
  pickManagedQuery,
  emit,
);

const showTagFilterModal = ref(false);

const hasSelectedTags = computed(() => Array.isArray(draft.value.filterTags) && draft.value.filterTags.length > 0);
const hasSelectedPassage = computed(() => Boolean(draft.value.filterPassageStartVerseId && draft.value.filterPassageEndVerseId));

const selectedTags = useResolvedPassageNoteTags(() => draft.value.filterTags ?? [], {
  tags: allTags,
  keepUnknown: true,
  defaultColor: 'var(--mbl-bg-disabled)',
});

const baseRangeModel = usePassageRangeModel(draft, setDraft);

// Choosing a passage flips the sort to scripture order, and clearing it flips
// back — but only from the other mode's default, so an explicit choice (Oldest
// First, or Newest First alongside a passage) is never stomped. This lives in
// the setter rather than a watcher on `hasSelectedPassage` because `useDraftQuery`
// re-syncs the draft from `appliedQuery` whenever it is clean; a watcher would
// fire on that sync too and spuriously dirty the draft.
const passageRangeModel = computed<DraftPassageRange | null>({
  get: () => baseRangeModel.value,
  set(range: DraftPassageRange | null) {
    const hadPassage = Boolean(baseRangeModel.value);
    const hasPassage = Boolean(range?.startVerseId && range?.endVerseId);
    baseRangeModel.value = range;
    if (hasPassage === hadPassage) { return; }
    const previousDefault = defaultPassageNotesSort(hadPassage);
    if (draft.value.sortOn === previousDefault.sortOn && draft.value.sortDirection === previousDefault.sortDirection) {
      setDraft(defaultPassageNotesSort(hasPassage));
    }
  },
});

const onlyUntaggedNotes = computed({
  get(): boolean {
    return draft.value.filterTagMatching === 'exact' &&
      Array.isArray(draft.value.filterTags) &&
      draft.value.filterTags.length === 0;
  },
  set(enabled: boolean) {
    if (enabled) {
      setDraft({ filterTags: [], filterTagMatching: 'exact' });
      return;
    }
    if (draft.value.filterTagMatching === 'exact' && (!draft.value.filterTags || draft.value.filterTags.length === 0)) {
      setDraft({ filterTagMatching: 'any' });
    }
  },
});

const draftSort = computed({
  get(): string {
    return `${draft.value.sortOn}:${draft.value.sortDirection}`;
  },
  set(value: string) {
    const [sortOn, sortDirection] = (value || '').split(':');
    const validSortOn: PassageNotesSortOn =
      sortOn === 'createdAt' || sortOn === 'passage' ? sortOn : DEFAULT_DRAFT.sortOn;
    const validSortDirection: PassageNotesSortDirection =
      sortDirection === 'ascending' || sortDirection === 'descending' ? sortDirection : DEFAULT_DRAFT.sortDirection;
    setDraft({ sortOn: validSortOn, sortDirection: validSortDirection });
  },
});

function openTagFilterModal() {
  showTagFilterModal.value = true;
}

function closeTagFilterModal() {
  showTagFilterModal.value = false;
}

function clearTagSelection() {
  setDraft({ filterTags: [], filterTagMatching: 'any' });
}

function onTagIdsChange(tagIds: Array<string>) {
  const nextTagIds = (Array.isArray(tagIds) ? tagIds : []).map(String);
  const hadNoTags = !Array.isArray(draft.value.filterTags) || draft.value.filterTags.length === 0;
  if (nextTagIds.length && draft.value.filterTagMatching === 'exact' && hadNoTags) {
    setDraft({ filterTags: nextTagIds, filterTagMatching: 'any' });
    return;
  }
  setDraft({ filterTags: nextTagIds });
}

// Enter in the search-text field or the passage VerseInput lands here (the
// VerseInput itself withholds its `enter` event while its text is invalid, so
// by the time we get here there's nothing left to validate) — it just reuses
// the same apply path as the Apply button, gated by the same dirty check.
function onSubmit() {
  if (!isDirty.value) { return; }
  applyDraft();
}

</script>

<style scoped>
.passage-notes-query-manager__divider {
  margin: var(--mbl-space-md) 0;
}

.passage-notes-query-manager__tag-actions {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
}

.passage-notes-query-manager__selected-tags {
  margin-bottom: var(--mbl-space-xs);
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs);
}

.passage-notes-query-manager__selected-tag {
  display: inline-flex;
  align-items: center;
  position: relative;
  gap: var(--mbl-space-xs);
  max-width: 100%;
  font-size: 0.85rem;
  line-height: 1.2;
  padding: var(--mbl-space-3xs) var(--mbl-space-xs) var(--mbl-space-3xs) var(--mbl-space-xs);
  border-radius: var(--mbl-radius-sm);
  color: var(--mbl-text);
  background: var(--mbl-tag-option-bg);
  border: 1px solid var(--mbl-tag-option-border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.passage-notes-query-manager__selected-tag::before {
  content: '';
  width: 0.45rem;
  height: 0.8rem;
  border-radius: var(--mbl-radius-pill);
  background: var(--tag-color);
  flex: 0 0 auto;
}

.passage-notes-query-manager__actions {
  display: flex;
  gap: var(--mbl-space-xs);
  margin-top: var(--mbl-space-md);
}

.passage-notes-query-manager__radio-option {
  display: grid;
  grid-template-columns: 1.25rem 1fr;
  grid-template-rows: auto auto;
  gap: var(--mbl-space-3xs) var(--mbl-space-xs);
  align-items: start;
}

.passage-notes-query-manager__radio-option input {
  grid-column: 1;
  grid-row: 1 / span 2;
  margin-top: var(--mbl-space-2xs);
}

.passage-notes-query-manager__radio-title {
  grid-column: 2;
  grid-row: 1;
}

.passage-notes-query-manager__radio-help {
  grid-column: 2;
  grid-row: 2;
  font-size: 0.9em;
  color: var(--mbl-text-85);
}
</style>
