<template>
  <div v-if="showCard" class="mbl-message mbl-message--info reading-tracker-reset-card" data-testid="reading-tracker-reset-card">
    <div class="mbl-message__header">
      {{ t('header') }}
    </div>
    <div class="mbl-message__body">
      <p>{{ t('message') }}</p>
      <div class="mbl-button-group">
        <button class="mbl-button mbl-button--primary" :disabled="!mounted || saving" @click="startFresh">
          {{ t('start_fresh') }}
        </button>
        <button class="mbl-button mbl-button--light" :disabled="!mounted" @click="dismiss">
          {{ tc('actions.dismiss') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useToastStore } from '~/stores/toast';
import { useDialogStore } from '~/stores/dialog';

const { t } = useTranslation('today', { keyPrefix: 'readingTrackerResetCard' });
const { t: tc } = useTranslation('common');

const logEntriesStore = useLogEntriesStore();
const userSettingsStore = useUserSettingsStore();
const toastStore = useToastStore();
const dialogStore = useDialogStore();

const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const saving = ref(false);

const showCard = computed(() =>
  logEntriesStore.isLoaded &&
  userSettingsStore.isLoaded &&
  logEntriesStore.isBibleComplete &&
  !logEntriesStore.hasLogEntriesForToday &&
  !userSettingsStore.readingTrackerResetDelayed,
);

async function startFresh() {
  saving.value = true;
  const today = dayjs().format('YYYY-MM-DD');
  const success = await userSettingsStore.updateSettings({ lookBackDate: today });
  saving.value = false;
  if (!success) {
    toastStore.add({ type: 'error', text: t('error_saving') });
    return;
  }
  await dialogStore.alert({ message: t('success_message') });
}

function dismiss() {
  userSettingsStore.dismissReadingTrackerReset();
}
</script>

<style scoped>
.reading-tracker-reset-card {
  margin-bottom: var(--mbl-space-xl);
}
</style>
