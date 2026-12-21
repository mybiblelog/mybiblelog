<template>
  <app-modal :open="store.open" :title="store.passageNote.id ? t('edit_note') : tn('new_note')" @close="handleClose">
    <template #content>
      <form data-testid="note-editor" @submit.prevent="handleSave">
        <div v-if="formError" class="mbl-help mbl-help--danger">
          {{ formErrorMessage }}
        </div>

        <div class="mbl-field passages-title">
          <label class="mbl-label">{{ t('passages') }}</label>
          <button
            class="mbl-button mbl-button--primary mbl-button--sm"
            type="button"
            data-testid="note-editor-add-passage"
            :disabled="editingPassage > -1"
            @click.prevent="addPassage"
          >
            {{ t('add_passage') }}
          </button>
        </div>
        <div class="passage-list">
          <div v-for="(passage, index) in store.passageNote.passages" :key="index" class="passage-line">
            <div class="passage">
              <template v-if="editingPassage === index">
                <passage-selector :populate-with="passage" @change="(updatedPassage) => passageSelectorChange(index, updatedPassage)" />
              </template>
              <template v-else>
                <button
                  class="mbl-button"
                  type="button"
                  :disabled="editingPassage > -1 || editingNewPassage"
                  @click.prevent="startEditPassage(index)"
                >
                  {{ displayVerseRange(passage) }}
                </button>
              </template>
            </div>
            <div class="mbl-button-group">
              <template v-if="editingPassage === index">
                <button
                  class="mbl-button mbl-button--primary mbl-button--sm"
                  type="button"
                  :disabled="!editingPassageIsDirty"
                  @click.prevent="saveAndStopEditPassage(index)"
                >
                  {{ tc('actions.done') }}
                </button>
                <button
                  class="mbl-button mbl-button--sm"
                  type="button"
                  :disabled="editingPassage > -1 && editingPassage !== index"
                  @click.prevent="cancelAndStopEditPassage(index)"
                >
                  {{ tc('actions.cancel') }}
                </button>
              </template>
              <template v-else>
                <button
                  class="mbl-button mbl-button--danger mbl-button--sm"
                  type="button"
                  :disabled="editingPassage > -1 && editingPassage !== index"
                  @click.prevent="removePassage(index)"
                >
                  {{ t('remove') }}
                </button>
              </template>
            </div>
          </div>
          <div v-if="!store.passageNote.passages.length" class="passage-line">
            <div>{{ t('no_passages') }}</div>
          </div>
        </div>

        <div class="mbl-field">
          <label class="mbl-label">{{ t('content') }}</label>
          <div class="mbl-control">
            <textarea
              class="mbl-textarea"
              data-testid="note-editor-content"
              :value="store.passageNote.content"
              :disabled="editingPassage > -1"
              maxlength="3000"
              rows="6"
              @input="onContentInput"
            />
            <p class="mbl-help">
              {{ store.passageNote.content.length }}/3000 {{ t('characters') }}
            </p>
          </div>
        </div>

        <div class="mbl-field">
          <label class="mbl-label">{{ t('tags') }}</label>
          <div class="passage-note-editor-tags">
            <div class="passage-note-editor-tags__selected">
              <passage-note-tag-pill v-for="tag in selectedTags" :key="tag.id" :tag="tag" />
              <em v-if="!selectedTags.length" class="passage-note-editor-tags__none">
                {{ t('no_tags_selected') }}
              </em>
            </div>
            <div class="passage-note-editor-tags__actions">
              <button
                class="mbl-button mbl-button--sm"
                type="button"
                data-testid="note-editor-manage-tags"
                @click.prevent="openManageTags"
              >
                {{ t('manage_tags') }}
              </button>
            </div>
          </div>
        </div>
      </form>
    </template>
    <template #footer>
      <button
        class="mbl-button mbl-button--primary"
        type="button"
        data-testid="note-editor-submit"
        :disabled="!isValid || store.submitting"
        @click="handleSave"
      >
        {{ store.passageNote.id ? tc('actions.save') : tc('actions.save') }}
      </button>
      <button class="mbl-button mbl-button--light" type="button" @click="handleClose">
        {{ tc('actions.close') }}
      </button>
    </template>
  </app-modal>

  <passage-note-manage-tags-modal
    :open="showManageTagsModal"
    :passage-note-tags="allTags"
    :selected-tag-ids="draftSelectedTagIds"
    @change="draftSelectedTagIds = $event"
    @done="applyManageTags"
    @cancel="closeManageTags"
  />
</template>

<script setup lang="ts">
import { Bible, type ApiErrorDetail } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import PassageSelector from '~/components/forms/PassageSelector.vue';
import PassageNoteTagPill from '~/components/notes/PassageNoteTagPill.vue';
import PassageNoteManageTagsModal from '~/components/popups/PassageNoteManageTagsModal.vue';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';
import { useDialogStore } from '~/stores/dialog';

const { t, locale } = useTranslation('notes', { keyPrefix: 'passageNoteEditorModal' });
const { te: hasApiError } = useTranslation('errors', { keyPrefix: 'api_error' });
const { t: tc } = useTranslation('common');
const { t: tn } = useTranslation('notes');
const { $terr } = useNuxtApp();
const store = usePassageNoteEditorStore();
const passageNoteTagsStore = usePassageNoteTagsStore();

const formError = ref<ApiErrorDetail | null>(null);
const editingPassage = ref(-1);
const editingPassageOriginalValue = ref<string | null>(null);
const editingNewPassage = ref(false);
const showManageTagsModal = ref(false);
const draftSelectedTagIds = ref<Array<string>>([]);

const allTags = computed(() => passageNoteTagsStore.passageNoteTags ?? []);

// Save failures surface as an `ApiErrorDetail` ({ field, code }), so the code has
// to be translated — rendering the detail itself prints "[object Object]".
const formErrorMessage = computed(() => {
  if (!formError.value) { return ''; }
  return hasApiError(formError.value.code) ? $terr(formError.value) : t('could_not_save');
});

const selectedTags = useResolvedPassageNoteTags(() => store.passageNote.tags ?? [], {
  tags: allTags,
  placeholderLabel: () => t('loading'),
});

const isValid = computed(() => {
  if (editingPassage.value > -1) { return false; }
  // A note requires at least passages OR content to be populated.
  return Boolean(store.passageNote.content.length || store.passageNote.passages.length);
});

const editingPassageIsDirty = computed(() => {
  if (editingPassage.value === -1) { return false; }
  const passage = store.passageNote.passages[editingPassage.value] as { startVerseId?: number; endVerseId?: number };
  if (editingNewPassage.value) {
    return Bible.validateRange(passage?.startVerseId as number, passage?.endVerseId as number);
  }
  return JSON.stringify(passage) !== editingPassageOriginalValue.value;
});

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function displayVerseRange(passage: { startVerseId?: number; endVerseId?: number; empty?: boolean }) {
  if (!passage?.startVerseId || !passage?.endVerseId) { return ''; }
  return Bible.displayVerseRange(passage.startVerseId, passage.endVerseId, locale.value);
}

function passageSelectorChange(index: number, { startVerseId, endVerseId }: { startVerseId: number; endVerseId: number }) {
  const updated = clone(store.passageNote);
  updated.passages.splice(index, 1, { startVerseId, endVerseId });
  store.updatePassageNote(updated);
}

function addPassage() {
  const updated = clone(store.passageNote);
  updated.passages.push({ empty: true });
  store.updatePassageNote(updated);
  editingPassage.value = updated.passages.length - 1;
  editingNewPassage.value = true;
}

function startEditPassage(index: number) {
  if (editingNewPassage.value || editingPassage.value > -1) { return; }
  editingPassageOriginalValue.value = JSON.stringify(store.passageNote.passages[index]);
  editingPassage.value = index;
}

function saveAndStopEditPassage(index: number) {
  const passage = store.passageNote.passages[index] as { startVerseId?: number; endVerseId?: number };
  if (Bible.validateRange(passage?.startVerseId as number, passage?.endVerseId as number)) {
    editingPassage.value = -1;
    editingNewPassage.value = false;
    editingPassageOriginalValue.value = null;
  }
}

function cancelAndStopEditPassage(index: number) {
  if (editingNewPassage.value) {
    removePassage(editingPassage.value);
  }
  else {
    const updated = clone(store.passageNote);
    updated.passages.splice(index, 1, JSON.parse(editingPassageOriginalValue.value as string));
    store.updatePassageNote(updated);
  }
  editingPassage.value = -1;
  editingNewPassage.value = false;
  editingPassageOriginalValue.value = null;
}

async function removePassage(index: number) {
  if (!editingNewPassage.value) {
    const confirmed = await useDialogStore().confirm({
      message: t('are_you_sure'),
      confirmButtonType: 'danger',
    });
    if (!confirmed) { return; }
  }
  if (editingPassage.value === index) {
    editingPassage.value = -1;
  }
  const updated = clone(store.passageNote);
  updated.passages.splice(index, 1);
  store.updatePassageNote(updated);
  editingNewPassage.value = false;
  editingPassageOriginalValue.value = null;
}

function onContentInput(e: Event) {
  const updated = clone(store.passageNote);
  updated.content = (e.target as HTMLTextAreaElement).value;
  store.updatePassageNote(updated);
}

function updateSelectedTags(tagIds: Array<string>) {
  const updated = clone(store.passageNote);
  updated.tags = tagIds;
  store.updatePassageNote(updated);
}

function openManageTags() {
  draftSelectedTagIds.value = clone(store.passageNote.tags ?? []);
  showManageTagsModal.value = true;
}

function closeManageTags() {
  showManageTagsModal.value = false;
}

function applyManageTags(tagIds: Array<string>) {
  updateSelectedTags(tagIds);
  closeManageTags();
}

async function handleSave() {
  if (!isValid.value) { return; }
  formError.value = null;
  const result = await store.savePassageNote();
  if (!result) {
    formError.value = store.errors?._form ?? { field: null, code: 'unknown_error' };
  }
}

async function handleClose() {
  await store.closeEditor();
}

// Reset transient editing state whenever the editor opens or closes.
watch(() => store.open, () => {
  editingPassage.value = -1;
  editingPassageOriginalValue.value = null;
  editingNewPassage.value = false;
  showManageTagsModal.value = false;
  formError.value = null;
});
</script>

<style scoped>
.passages-title {
  display: flex;
  justify-content: space-between;
}

.passage-list {
  margin-bottom: var(--mbl-space-xs);
}

.passage-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  padding: var(--mbl-space-2xs) 0;
  border: 0 solid var(--mbl-border-strong);
  border-top-width: 1px;
}

.passage-line:first-child {
  border-top-style: solid;
}

.passage-line:last-child {
  border-bottom-width: 1px;
  border-bottom-style: solid;
}

.passage-line .passage {
  margin: var(--mbl-space-2xs) 0;
}

.passage-note-editor-tags {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--mbl-space-sm);
}

.passage-note-editor-tags__selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  flex: 1;
}

.passage-note-editor-tags__actions {
  flex-shrink: 0;
}

.passage-note-editor-tags__none {
  opacity: 0.8;
}
</style>
