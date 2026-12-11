<template>
  <app-modal :open="logEntryEditorStore.open" :title="modalTitle" @close="handleClose">
    <template #content>
      <log-entry-editor-form />
    </template>
    <template #footer>
      <button
        class="mbl-button mbl-button--primary"
        :disabled="!logEntryEditorStore.isValid || logEntryEditorStore.submitting"
        data-testid="log-entry-editor-submit"
        @click="handleSave"
      >
        {{ logEntryEditorStore.logEntry.id ? tc('actions.save') : t('add') }}
      </button>
      <button class="mbl-button mbl-button--light" data-testid="log-entry-editor-close" @click="handleClose">
        {{ tc('actions.close') }}
      </button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import AppModal from '~/components/popups/AppModal.vue';
import LogEntryEditorForm from '~/components/forms/LogEntryEditorForm.vue';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useDialogStore } from '~/stores/dialog';

const { t } = useTranslation('log', { keyPrefix: 'logEntryEditorModal' });
const { t: tc } = useTranslation('common');
const logEntryEditorStore = useLogEntryEditorStore();
const userSettingsStore = useUserSettingsStore();
const dialogStore = useDialogStore();

const modalTitle = computed(() =>
  logEntryEditorStore.logEntry?.id ? t('edit_entry') : tc('log_actions.add_entry'),
);

const handleClose = () => {
  logEntryEditorStore.closeEditor({
    confirmMessage: t('messaging.are_you_sure_close_editor'),
  });
};

const handleSave = async () => {
  const entryDate = logEntryEditorStore.logEntry?.date;
  const result = await logEntryEditorStore.saveLogEntry();
  if (result && entryDate) {
    const lookBackDate = userSettingsStore.settings.lookBackDate;
    if (lookBackDate && entryDate < lookBackDate) {
      dialogStore.alert({ message: t('messaging.entry_before_tracker_start_date') });
    }
  }
};
</script>
