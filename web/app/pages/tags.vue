<template>
  <div class="content-column">
    <header class="page-header">
      <h2 class="mbl-title">
        {{ t('note_tags') }}
      </h2>
      <div class="mbl-button-group mbl-button-group--start">
        <NuxtLink class="mbl-button" :to="localePath('notes')">
          {{ tc('nav.notes') }}
          <caret-right-icon style="margin-left: 0.2rem;" />
        </NuxtLink>
        <button class="mbl-button mbl-button--primary" :disabled="!hydrated" data-testid="tag-new" @click="openNewTagEditor">
          {{ t('new') }}
        </button>
      </div>
    </header>

    <div class="tag-sort-row">
      <div class="mbl-field mbl-field--addons mbl-field--flush">
        <div class="mbl-control">
          <span class="mbl-button mbl-button--static">{{ tc('sort.label') }}</span>
        </div>
        <div class="mbl-control mbl-control--expanded">
          <div class="mbl-select">
            <select :value="passageNoteTagsStore.sortOrder" :disabled="!hydrated" data-testid="tag-sort-order" @change="onSortOrderChange">
              <option value="label:ascending">
                {{ t('sort_az') }}
              </option>
              <option value="createdAt:descending">
                {{ tc('sort.newest_first') }}
              </option>
              <option value="createdAt:ascending">
                {{ tc('sort.oldest_first') }}
              </option>
              <option value="noteCount:descending">
                {{ t('sort_most_notes') }}
              </option>
              <option value="noteCount:ascending">
                {{ t('sort_fewest_notes') }}
              </option>
              <option value="color:hue">
                {{ t('sort_color') }}
              </option>
            </select>
          </div>
        </div>
      </div>
      <div class="mbl-control tag-search">
        <input
          v-model="searchText"
          class="mbl-input"
          type="text"
          :disabled="!hydrated"
          :placeholder="t('search_placeholder')"
          :aria-label="t('search_placeholder')"
          data-testid="tag-search"
        >
      </div>
    </div>

    <div>
      <div
        v-for="tag in visibleTags"
        :key="tag.id"
        class="tag-line mbl-card mbl-card--list-item"
        data-testid="tag-line"
      >
        <div>
          <div class="passage-note-tag" data-testid="tag-label" :style="{ backgroundColor: tag.color }">
            {{ tag.label }}
          </div>
          <div v-if="tag.description" class="tag-description">
            {{ tag.description }}
          </div>
        </div>
        <div class="tag-footer">
          <div class="mbl-button-group mbl-button-group--end tag-footer--buttons">
            <button
              class="mbl-button mbl-button--sm"
              data-testid="tag-notes-count"
              :data-note-count="tag.noteCount ?? 0"
              :disabled="!hydrated"
              @click="viewTagNotes(tag)"
            >
              {{ t('notes_count', { count: tag.noteCount ?? 0 }) }}
            </button>
            <button class="mbl-button mbl-button--sm" :disabled="!hydrated" data-testid="tag-edit" @click="openEditTagEditor(tag)">
              {{ tc('actions.edit') }}
            </button>
            <button class="mbl-button mbl-button--sm" :disabled="!hydrated" data-testid="tag-delete" @click="deleteTag(tag.id)">
              {{ tc('actions.delete') }}
            </button>
          </div>
        </div>
      </div>
      <skeleton-loader v-if="loading && !passageNoteTagsStore.passageNoteTags.length" variant="tag" :count="3" />
      <div v-if="!loading && !passageNoteTagsStore.passageNoteTags.length" class="tag-line mbl-card mbl-card--list-item">
        <div class="mbl-text-center">
          {{ t('no_tags') }}
        </div>
      </div>
      <div v-else-if="!loading && !visibleTags.length" class="tag-line mbl-card mbl-card--list-item" data-testid="tag-no-matches">
        <div class="mbl-text-center">
          {{ t('no_matching_tags') }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { usePassageNoteTagEditorStore } from '~/stores/passage-note-tag-editor';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';
import { encodePassageNotesQueryToRoute, ApiError } from '@mybiblelog/shared';

definePageMeta({ middleware: ['auth'] });
const { t } = useTranslation('notes', { keyPrefix: 'tagsPage' });
const { te: hasApiError } = useTranslation('errors', { keyPrefix: 'api_error' });
const { t: tc } = useTranslation('common');
const { $terr } = useNuxtApp();
useHead({ title: () => t('note_tags') });

const localePath = useLocalePath();
const router = useRouter();
const passageNoteTagsStore = usePassageNoteTagsStore();
const tagEditorStore = usePassageNoteTagEditorStore();

const hydrated = useHydrated();
const loading = ref(true);
const searchText = ref('');

// Case- and accent-insensitive, matching the collator sensitivity used for A-Z sorting
function foldForSearch(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
}

const visibleTags = computed(() => {
  const query = foldForSearch(searchText.value.trim());
  if (!query) { return passageNoteTagsStore.passageNoteTags; }
  return passageNoteTagsStore.passageNoteTags.filter(tag => foldForSearch(tag.label ?? '').includes(query));
});

onMounted(async () => {
  try {
    await passageNoteTagsStore.loadPassageNoteTags();
  }
  finally {
    loading.value = false;
  }
});

function onSortOrderChange(e: Event) {
  const value = (e.target as HTMLSelectElement).value;
  passageNoteTagsStore.setPassageNoteTagSortOrder({ sortOrder: value, persist: true });
}

function openNewTagEditor() {
  tagEditorStore.openEditor(null);
}

function openEditTagEditor(tag: { id: string; label?: string; color?: string; description?: string }) {
  tagEditorStore.openEditor(tag as Parameters<typeof tagEditorStore.openEditor>[0]);
}

function viewTagNotes(tag: { id: string }) {
  const query = encodePassageNotesQueryToRoute({ filterTags: [String(tag.id)], offset: 0 });
  router.push({ path: '/notes', query });
}

async function deleteTag(id: string) {
  const dialogStore = useDialogStore();
  const toastStore = useToastStore();

  const tag = passageNoteTagsStore.passageNoteTags.find(t => t.id === id);
  if (tag && (tag.noteCount ?? 0) > 0) {
    await dialogStore.alert({ message: t('cannot_delete_tag_in_use') });
    return;
  }

  const confirmed = await dialogStore.confirm({
    message: t('confirm_delete_tag'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }

  try {
    const success = await passageNoteTagsStore.deletePassageNoteTag(id);
    if (!success) {
      toastStore.add({ type: 'error', text: t('tag_not_deleted') });
    }
  }
  catch (error) {
    // The server rejects a tag that is still attached to notes, which the
    // client-side pre-check above can miss if its noteCount is raced.
    toastStore.add({ type: 'error', text: deleteErrorMessage(error) });
  }
}

// Delete failures arrive as an ApiError whose `errors` carry an `ApiErrorDetail`
// ({ field, code }); the code has to be translated to be readable.
function deleteErrorMessage(error: unknown): string {
  const detail = error instanceof ApiError ? error.errors[0] : null;
  if (!detail) { return t('tag_not_deleted'); }
  return hasApiError(detail.code) ? $terr(detail) : t('tag_not_deleted');
}
</script>

<style scoped>
.tag-sort-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--mbl-space-sm);
  margin: var(--mbl-space-2xs) 0 var(--mbl-space-md);
}

.tag-search {
  flex: 1 1 10rem;
  max-width: 18rem;
}

/* Match the pill radius the sort addons group gets from --mbl-radius-button,
   so the two controls read as one family. */
.tag-search .mbl-input {
  border-radius: var(--mbl-radius-button);
}

@mixin mbl-mobile {
  .tag-sort-row {
    gap: var(--mbl-space-xs);
  }

  /* Share one row when both fit; when the input's basis doesn't fit, it wraps
     and flex-grow then makes each control fill its own line, so the two read
     as a matched pair either way. 7rem is tuned against the sort group's
     ~219px intrinsic width: 375px-wide phones keep one row in English, 360px
     ones and the longer locales stack. min-width is only an overflow guard
     for a sort group wider than the whole column. */
  .tag-sort-row > .mbl-field--addons {
    flex: 1 1 auto;
    min-width: 0;
  }

  .tag-search {
    flex: 1 1 7rem;
    max-width: none;
  }

  /* .mbl-select is inline-block with no intrinsic full width, so the expanded
     control needs this to actually take the space it was granted. */
  .tag-sort-row .mbl-select,
  .tag-sort-row .mbl-select select {
    width: 100%;
  }

  .tag-sort-row .mbl-select select {
    text-overflow: ellipsis;
  }
}

.tag-line {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  margin: var(--mbl-space-md) 0;
}

.tag-footer {
  margin-top: var(--mbl-space-2xs);
  display: flex;
  justify-content: flex-end;
}

.passage-note-tag {
  color: var(--mbl-on-accent);
  text-shadow: 0 0 2px var(--mbl-text-stronger);
  padding: var(--mbl-space-2xs) var(--mbl-space-xs);
  border-radius: var(--mbl-radius-lg);
  overflow-x: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tag-description {
  white-space: pre-wrap;
  margin: var(--mbl-space-xs) 0;
  padding: 0 var(--mbl-space-xs);
}
</style>
