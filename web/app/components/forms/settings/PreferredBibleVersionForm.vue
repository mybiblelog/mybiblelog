<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ t('start_page.preferred_bible_version.title') }}
    </h2>

    <div class="mbl-box field-box">
      <div class="mbl-field">
        <label class="mbl-label">{{ t('start_page.preferred_bible_version.translation_label') }}</label>
        <div class="mbl-control">
          <div class="mbl-select">
            <select v-model="preferredBibleVersion" data-testid="start-bible-version-select">
              <option value="" disabled>
                {{ tc('form.select_an_option') }}
              </option>
              <option v-for="option in bibleVersionOptions" :key="option.value" :value="option.value">
                {{ option.text }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="mbl-box field-box">
      <div class="mbl-field">
        <label class="mbl-label">{{ t('start_page.preferred_bible_version.app_label') }}</label>
        <div class="mbl-control">
          <div class="mbl-select">
            <select v-model="preferredBibleApp" data-testid="start-bible-app-select">
              <option value="" disabled>
                {{ tc('form.select_an_option') }}
              </option>
              <option v-for="option in bibleAppOptions" :key="option.value" :value="option.value">
                {{ option.text }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div v-if="error" class="mbl-help mbl-help--danger">
      {{ error }}
    </div>

    <div class="mbl-content">
      <p class="mbl-help">
        {{ t('start_page.preferred_bible_version.change_hint') }}
      </p>
    </div>

    <div class="mbl-field">
      <div class="mbl-control mbl-button-group">
        <button class="mbl-button" :disabled="isSaving" @click="handlePrevious">
          {{ previousButtonText }}
        </button>
        <button
          class="mbl-button mbl-button--primary"
          data-testid="start-bible-next"
          :disabled="isSaving || !preferredBibleVersion || !preferredBibleApp"
          @click="handleSubmit"
        >
          {{ nextButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { bibleVersionOptions as allBibleVersionOptions, bibleAppOptions, localeVersionGroups } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = withDefaults(defineProps<{
  initialValue?: string;
  initialBibleApp?: string;
  nextButtonText?: string;
  previousButtonText?: string;
  showToast?: boolean;
}>(), {
  initialValue: '',
  initialBibleApp: '',
  nextButtonText: 'Save and Continue',
  previousButtonText: 'Back',
  showToast: true,
});

const emit = defineEmits<{
  next: [];
  previous: [];
  saved: [value: { preferredBibleVersion: string; preferredBibleApp: string }];
}>();

const { t, locale } = useTranslation('settings', { keyPrefix: 'preferredBibleVersionForm' });
const { t: tc } = useTranslation('common');

const preferredBibleVersion = ref(props.initialValue || '');
const preferredBibleApp = ref(props.initialBibleApp || '');

const { isSaving, error, submit: handleSubmit } = useSettingsWizardStep({
  validate: () => Boolean(preferredBibleVersion.value && preferredBibleApp.value),
  save: () => useUserSettingsStore().updateSettings({
    preferredBibleVersion: preferredBibleVersion.value as never,
    preferredBibleApp: preferredBibleApp.value as never,
  }),
  successMessage: () => t('messaging.preferred_bible_settings_saved_successfully'),
  errorMessage: () => tc('status.unable_to_save'),
  showToast: () => props.showToast,
  onSuccess: () => {
    emit('saved', { preferredBibleVersion: preferredBibleVersion.value, preferredBibleApp: preferredBibleApp.value });
    emit('next');
  },
});

const bibleVersionOptions = computed(() => {
  const group = (localeVersionGroups as Record<string, string[]>)[locale.value] || [];
  return [...allBibleVersionOptions].sort((a, b) => {
    const aLocal = group.includes(a.value);
    const bLocal = group.includes(b.value);
    if (aLocal === bLocal) { return 0; }
    return aLocal ? -1 : 1;
  });
});

watch(() => props.initialValue, (newValue) => {
  if (newValue) { preferredBibleVersion.value = newValue; }
});
watch(() => props.initialBibleApp, (newValue) => {
  if (newValue) { preferredBibleApp.value = newValue; }
});

function handlePrevious() {
  emit('previous');
}
</script>

<style scoped>
.field-box {
  margin-bottom: var(--mbl-space-xl);
}

.field-box .label {
  font-weight: normal;
  margin-bottom: var(--mbl-space-sm);
}

select {
  max-width: 65vw;
}
</style>
