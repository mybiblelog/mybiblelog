<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ts('sections.reminder') }}
    </h2>
    <p>
      {{ t('info.p1a') }}
      {{ t('info.p1b') }}
    </p>
    <p>
      {{ t('info.p2a') }}
      {{ t('info.p2b') }}
    </p>
    <p>
      {{ t('info.p3') }}
    </p>
    <div class="mbl-field">
      <div class="mbl-control">
        <label class="mbl-checkbox">
          <input v-model="reminderForm.active" type="checkbox" data-testid="settings-reminder-active" :disabled="!mounted"> {{ t('form.i_want_to_receive_a_daily_reminder_email') }}
        </label>
      </div>
    </div>
    <div class="mbl-field">
      <div class="mbl-control">
        <label class="mbl-label">{{ t('form.reminder_time') }}</label>
        <input v-model="reminderForm.time" class="mbl-input mbl-input--short" type="time" data-testid="settings-reminder-time" :disabled="!mounted">
      </div>
    </div>
    <div class="mbl-field">
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-reminder-save" :disabled="!mounted || saving" @click="handleReminderSubmit">
          {{ t('form.save_preferences') }}
        </button>
      </div>
    </div>
    <div v-if="formError" class="mbl-help mbl-help--danger">
      {{ formError }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth'] });
const { t } = useTranslation('settings', { keyPrefix: 'settingsReminderPage' });
const { t: ts } = useTranslation('settings');
useHead({ title: () => ts('sections.reminder'), meta: [{ name: 'robots', content: 'noindex' }] });

const toastStore = useToastStore();

const mounted = ref(false);
const saving = ref(false);
const formError = ref('');

const reminderForm = reactive({
  time: '',
  active: false,
});

onMounted(async () => {
  const { $http } = useNuxtApp();
  try {
    const { data } = await $http.get<{ hour: number; minute: number; active: boolean }>('/api/reminders/daily-reminder');
    const { hour, minute, active } = data;
    reminderForm.time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    reminderForm.active = active;
  }
  catch {
    formError.value = t('messaging.an_unknown_error_occurred');
  }
  finally {
    mounted.value = true;
  }
});

async function handleReminderSubmit() {
  if (saving.value) { return; }
  saving.value = true;
  formError.value = '';

  const { time, active } = reminderForm;
  const hourMinuteRE = /(\d+):(\d+)/;
  if (!hourMinuteRE.test(time)) {
    formError.value = t('messaging.please_choose_a_time');
    saving.value = false;
    return;
  }
  const match = hourMinuteRE.exec(time);
  const hour = Number(match?.[1] ?? 0);
  const minute = Number(match?.[2] ?? 0);
  const timezoneOffset = new Date().getTimezoneOffset();

  try {
    const { $http } = useNuxtApp();
    await $http.patch('/api/reminders/daily-reminder', {
      hour,
      minute,
      timezoneOffset,
      active,
    });
    toastStore.add({
      type: 'success',
      text: t('messaging.reminder_settings_updated_successfully'),
    });
  }
  catch {
    formError.value = t('messaging.an_unknown_error_occurred');
  }
  finally {
    saving.value = false;
  }
}
</script>

<style scoped>
p {
  margin-bottom: var(--mbl-space-md);
}
</style>
