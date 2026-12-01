<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ t('start_page') }}
    </h2>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.startPage" data-testid="settings-start-page-select" :disabled="!mounted">
            <option value="" disabled>
              {{ t('select_an_option') }}
            </option>
            <option v-for="option in startPageOptions" :key="option.value" :value="option.value">
              {{ option.text }}
            </option>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-start-page-save" :disabled="!mounted || saving" @click="saveStartPage">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="errors.startPage" class="mbl-help mbl-help--danger">
      {{ errors.startPage }}
    </div>
    <p>{{ t('start_page_info') }}</p>
  </div>
</template>

<script setup lang="ts">
import { useUserSettingsStore } from '~/stores/user-settings';
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth'] });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const mounted = ref(false);
const saving = ref(false);
onMounted(() => { mounted.value = true; });

const { t } = useComponentI18n('pages/settings/start');
const userSettingsStore = useUserSettingsStore();
const toastStore = useToastStore();

const settings = computed(() => userSettingsStore.settings);
const form = reactive({ startPage: settings.value.startPage || 'start' });
const errors = reactive({ startPage: '' });

watch(settings, (s) => {
  form.startPage = s.startPage || 'start';
}, { immediate: true });

const startPageOptions = computed(() => [
  { text: t('today'), value: 'today' },
  { text: t('bible_books'), value: 'books' },
  { text: t('chapter_checklist'), value: 'checklist' },
  { text: t('calendar'), value: 'calendar' },
  { text: t('notes'), value: 'notes' },
]);

async function saveStartPage() {
  if (saving.value) { return; }
  saving.value = true;
  errors.startPage = '';
  try {
    const success = await userSettingsStore.updateSettings({ startPage: form.startPage });
    if (success) {
      toastStore.add({ type: 'success', text: t('start_page_saved') });
    }
    else {
      errors.startPage = t('unable_to_save_start_page');
    }
  }
  finally {
    saving.value = false;
  }
}
</script>

<style scoped>
select {
  max-width: 65vw;
}
</style>
