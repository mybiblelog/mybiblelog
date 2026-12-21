<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ts('sections.reading') }}
    </h2>
    <h3 class="mbl-title mbl-title--5">
      {{ t('canon.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.canon" data-testid="settings-canon-select" :disabled="!hydrated">
            <option value="common">
              {{ tb('common_books') }}
            </option>
            <option value="deuterocanonical">
              {{ tb('include_deuterocanonical') }}
            </option>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-canon-save" :disabled="!hydrated || saving" @click="saveCanon">
          {{ tc('actions.save') }}
        </button>
      </div>
    </div>
    <div v-if="canonError" class="mbl-help mbl-help--danger">
      {{ canonError }}
    </div>
    <p>{{ t('canon.info.1') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('daily_verse_count_goal.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <input
          v-model.number="form.dailyVerseCountGoal"
          class="mbl-input"
          type="number"
          min="1"
          max="1111"
          data-testid="settings-daily-goal-input"
          :disabled="!hydrated"
        >
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-daily-goal-save" :disabled="!hydrated || saving" @click="saveDailyVerseCountGoal">
          {{ tc('actions.save') }}
        </button>
      </div>
    </div>
    <div v-if="dailyVerseCountGoalError" class="mbl-help mbl-help--danger">
      {{ dailyVerseCountGoalError }}
    </div>
    <p>{{ t('daily_verse_count_goal.info.1') }}</p>
    <p>{{ t('daily_verse_count_goal.info.2', { dailyVerseCountGoal: form.dailyVerseCountGoal || 0, bibleReadingDays }) }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('look_back_date.title') }}
    </h3>
    <div v-if="showEarlyEntriesAlert" class="mbl-message mbl-message--info">
      <div class="mbl-message__body">
        {{ t('look_back_date.early_entries_alert', { date: displayDate(earliestLogEntryDate ?? '', locale) }) }}
      </div>
    </div>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <input
          v-model="form.lookBackDate"
          class="mbl-input"
          type="date"
          data-testid="settings-look-back-date-input"
          :disabled="!hydrated"
        >
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-look-back-date-save" :disabled="!hydrated || saving" @click="saveLookBackDate">
          {{ tc('actions.save') }}
        </button>
      </div>
    </div>
    <div v-if="lookBackDateError" class="mbl-help mbl-help--danger">
      {{ lookBackDateError }}
    </div>
    <p>
      {{ t('look_back_date.info.1') }}
      {{ t('look_back_date.info.2') }}
      {{ t('look_back_date.info.3') }}
    </p>
    <p>{{ t('look_back_date.info.4') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('preferred_bible_version.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.preferredBibleVersion" data-testid="settings-bible-version-select" :disabled="!hydrated">
            <option value="" disabled>
              {{ tc('form.select_an_option') }}
            </option>
            <optgroup v-for="group in groupedBibleVersionOptions" :key="group.locale" :label="group.label">
              <option v-for="option in group.options" :key="option.value" :value="option.value">
                {{ option.text }}
              </option>
            </optgroup>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-bible-version-save" :disabled="!hydrated || saving" @click="savePreferredBibleVersion">
          {{ tc('actions.save') }}
        </button>
      </div>
    </div>
    <div v-if="preferredBibleVersionError" class="mbl-help mbl-help--danger">
      {{ preferredBibleVersionError }}
    </div>
    <p>{{ t('preferred_bible_version.info.1') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('preferred_bible_app.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.preferredBibleApp" data-testid="settings-bible-app-select" :disabled="!hydrated">
            <option value="" disabled>
              {{ tc('form.select_an_option') }}
            </option>
            <option v-for="option in bibleAppOptions" :key="option.value" :value="option.value">
              {{ option.text }}
            </option>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-bible-app-save" :disabled="!hydrated || saving" @click="savePreferredBibleApp">
          {{ tc('actions.save') }}
        </button>
      </div>
    </div>
    <div v-if="preferredBibleAppError" class="mbl-help mbl-help--danger">
      {{ preferredBibleAppError }}
    </div>
    <p>{{ t('preferred_bible_app.info.1') }}</p>
    <div class="mbl-message">
      <div class="mbl-message__body">
        {{ t('preferred_bible_app.callout.1') }}
        {{ t('preferred_bible_app.callout.2') }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LocaleCode } from '@mybiblelog/shared';
import { Bible, bibleVersionNames, bibleAppOptions, localeVersionGroups, displayDate } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useLogEntriesStore } from '~/stores/log-entries';

definePageMeta({ middleware: ['auth'] });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const hydrated = useHydrated();
const saving = ref(false);

const { t, locale, i18n } = useTranslation('settings', { keyPrefix: 'settingsReadingPage' });
const { locales } = i18n;
const { t: tb } = useTranslation('bible');
const { t: tc } = useTranslation('common');
const { t: ts } = useTranslation('settings');
const userSettingsStore = useUserSettingsStore();
const logEntriesStore = useLogEntriesStore();

const settings = computed(() => userSettingsStore.settings);

type Canon = 'common' | 'deuterocanonical';
const toCanon = (includeDeuterocanonical: boolean): Canon =>
  includeDeuterocanonical ? 'deuterocanonical' : 'common';

const form = reactive({
  dailyVerseCountGoal: settings.value.dailyVerseCountGoal,
  lookBackDate: settings.value.lookBackDate,
  preferredBibleVersion: settings.value.preferredBibleVersion,
  preferredBibleApp: settings.value.preferredBibleApp,
  canon: toCanon(settings.value.includeDeuterocanonical) as Canon,
});

watch(settings, (s) => {
  form.dailyVerseCountGoal = s.dailyVerseCountGoal;
  form.lookBackDate = s.lookBackDate;
  form.preferredBibleVersion = s.preferredBibleVersion;
  form.preferredBibleApp = s.preferredBibleApp;
  form.canon = toCanon(s.includeDeuterocanonical);
}, { immediate: true });

const groupedBibleVersionOptions = computed(() => {
  const localeNames = new Map((locales.value as Array<{ code: LocaleCode; name: string }>).map(l => [l.code, l.name]));
  const localeCodes = Object.keys(localeVersionGroups) as LocaleCode[];

  return [...localeCodes]
    .sort((a, b) => {
      if (a === locale.value) { return -1; }
      if (b === locale.value) { return 1; }
      return 0;
    })
    .map(localeCode => ({
      locale: localeCode,
      label: localeNames.get(localeCode) ?? localeCode,
      options: localeVersionGroups[localeCode].map(value => ({ value, text: bibleVersionNames[value as keyof typeof bibleVersionNames] })),
    }));
});

const bibleReadingDays = computed(() => {
  if (!form.dailyVerseCountGoal) { return '?'; }
  const totalVerses = Bible.getTotalVerseCount(form.canon === 'deuterocanonical');
  return Math.ceil(totalVerses / form.dailyVerseCountGoal);
});

const earliestLogEntryDate = computed(() => {
  const entries = logEntriesStore.logEntries;
  if (!entries.length) { return null; }
  return entries.reduce((min, e) => (e.date < min ? e.date : min), entries[0]!.date);
});

const showEarlyEntriesAlert = computed(() => {
  const lookBackDate = settings.value.lookBackDate;
  return Boolean(earliestLogEntryDate.value && lookBackDate && earliestLogEntryDate.value < lookBackDate);
});

const { error: dailyVerseCountGoalError, submit: saveDailyVerseCountGoal } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ dailyVerseCountGoal: form.dailyVerseCountGoal }),
  successMessage: () => ts('messages.goal_saved'),
  errorMessage: () => ts('messages.invalid_goal'),
});

const { error: canonError, submit: saveCanon } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ includeDeuterocanonical: form.canon === 'deuterocanonical' }),
  successMessage: () => ts('messages.canon_saved'),
  errorMessage: () => tc('status.unable_to_save'),
});

const { error: lookBackDateError, submit: saveLookBackDate } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ lookBackDate: form.lookBackDate }),
  successMessage: () => t('messaging.look_back_date_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_look_back_date'),
});

const { error: preferredBibleVersionError, submit: savePreferredBibleVersion } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ preferredBibleVersion: form.preferredBibleVersion as never }),
  successMessage: () => t('messaging.preferred_bible_version_saved_successfully'),
  errorMessage: () => tc('status.unable_to_save'),
});

const { error: preferredBibleAppError, submit: savePreferredBibleApp } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ preferredBibleApp: form.preferredBibleApp as never }),
  successMessage: () => t('messaging.preferred_bible_app_saved_successfully'),
  errorMessage: () => tc('status.unable_to_save'),
});
</script>

<style scoped>
p {
  margin-bottom: var(--mbl-space-md);
}

select {
  max-width: 65vw;
}
</style>
