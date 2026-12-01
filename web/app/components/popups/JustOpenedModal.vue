<template>
  <app-modal
    :open="justOpenedStore.open"
    :title="t('just_opened')"
    @close="justOpenedStore.dismiss()"
  >
    <template #content>
      <p data-testid="just-opened-message">
        {{ t('you_opened', { passage: passageName }) }}
      </p>
      <div class="just-opened__actions">
        <button
          class="mbl-button mbl-button--primary"
          data-testid="just-opened-log"
          @click="logReading"
        >
          {{ t('log_reading') }}
        </button>
        <button
          class="mbl-button mbl-button--light"
          data-testid="just-opened-note"
          @click="takeNote"
        >
          {{ t('take_note') }}
        </button>
      </div>
    </template>
    <template #footer>
      <button
        class="mbl-button mbl-button--light"
        data-testid="just-opened-dismiss"
        @click="justOpenedStore.dismiss()"
      >
        {{ t('dismiss') }}
      </button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import { useJustOpenedStore } from '~/stores/just-opened';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';

const { t, locale } = useComponentI18n('components/popups/JustOpenedModal');
const justOpenedStore = useJustOpenedStore();

const passageName = computed(() => {
  const { startVerseId, endVerseId } = justOpenedStore;
  if (startVerseId === null || endVerseId === null) {
    return '';
  }
  return Bible.displayVerseRange(startVerseId, endVerseId, locale.value);
});

function logReading() {
  const { startVerseId, endVerseId } = justOpenedStore;
  justOpenedStore.dismiss();
  if (startVerseId === null || endVerseId === null) {
    return;
  }
  useLogEntryEditorStore().openEditor({
    id: null,
    date: dayjs().format('YYYY-MM-DD'),
    startVerseId,
    endVerseId,
  });
}

function takeNote() {
  const { startVerseId, endVerseId } = justOpenedStore;
  justOpenedStore.dismiss();
  if (startVerseId === null || endVerseId === null) {
    return;
  }
  usePassageNoteEditorStore().openEditor({
    passages: [{ startVerseId, endVerseId }],
    content: '',
  });
}
</script>
<style scoped>
.just-opened__actions {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
  margin-top: var(--mbl-space-md);
}

.just-opened__actions .mbl-button {
  width: 100%;
}
</style>
