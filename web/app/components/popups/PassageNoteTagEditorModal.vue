<template>
  <app-modal
    :open="tagEditorStore.open"
    :title="tagEditorStore.passageNoteTag.id ? t('edit_tag') : t('add_tag')"
    @close="handleEditorClose"
  >
    <template #content>
      <div v-if="editorError" class="mbl-help mbl-help--danger">
        {{ editorErrorMessage }}
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ t('label') }}</label>
        <div class="mbl-control">
          <input
            class="mbl-input"
            data-testid="tag-editor-label"
            type="text"
            :value="tagEditorStore.passageNoteTag.label"
            @input="onLabelInput"
          >
        </div>
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ t('color') }}</label>
        <div class="mbl-control">
          <input
            class="mbl-input"
            data-testid="tag-editor-color"
            type="color"
            :value="tagEditorStore.passageNoteTag.color"
            @input="onColorInput"
          >
        </div>
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ t('description') }}</label>
        <div class="mbl-control">
          <textarea
            class="mbl-textarea"
            data-testid="tag-editor-description"
            :value="tagEditorStore.passageNoteTag.description"
            @input="onDescriptionInput"
          />
        </div>
      </div>
    </template>
    <template #footer>
      <button
        class="mbl-button mbl-button--primary"
        data-testid="tag-editor-submit"
        :disabled="!tagEditorStore.passageNoteTag.label.trim() || tagEditorStore.submitting"
        @click="handleEditorSave"
      >
        {{ tc('actions.save') }}
      </button>
      <button class="mbl-button mbl-button--light" @click="handleEditorClose">
        {{ tc('actions.close') }}
      </button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import type { ApiErrorDetail } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import { usePassageNoteTagEditorStore } from '~/stores/passage-note-tag-editor';

const { t } = useTranslation('notes', { keyPrefix: 'passageNoteTagEditorModal' });
const { te: hasApiError } = useTranslation('errors', { keyPrefix: 'api_error' });
const { t: tc } = useTranslation('common');
const { $terr } = useNuxtApp();
const tagEditorStore = usePassageNoteTagEditorStore();

const editorError = ref<ApiErrorDetail | null>(null);

// Save failures surface as an `ApiErrorDetail` ({ field, code }), so the code has
// to be translated — rendering the detail itself prints "[object Object]".
const editorErrorMessage = computed(() => {
  if (!editorError.value) { return ''; }
  return hasApiError(editorError.value.code) ? $terr(editorError.value) : t('unknown_error');
});

watch(() => tagEditorStore.open, (isOpen) => {
  if (isOpen) { editorError.value = null; }
});

function onLabelInput(e: Event) {
  const target = e.target as HTMLInputElement;
  tagEditorStore.updatePassageNoteTag({ ...tagEditorStore.passageNoteTag, label: target.value });
}

function onColorInput(e: Event) {
  const target = e.target as HTMLInputElement;
  tagEditorStore.updatePassageNoteTag({ ...tagEditorStore.passageNoteTag, color: target.value });
}

function onDescriptionInput(e: Event) {
  const target = e.target as HTMLTextAreaElement;
  tagEditorStore.updatePassageNoteTag({ ...tagEditorStore.passageNoteTag, description: target.value });
}

async function handleEditorSave() {
  editorError.value = null;
  const result = await tagEditorStore.savePassageNoteTag();
  if (!result) {
    const { _form, ...fieldErrors } = tagEditorStore.errors;
    editorError.value = _form ?? Object.values(fieldErrors)[0] ?? { field: null, code: 'unknown_error' };
  }
}

async function handleEditorClose() {
  await tagEditorStore.closeEditor();
}
</script>
