<template>
  <NuxtLink class="mbl-card tracker-summary" :to="localePath('progress')" data-testid="bible-tracker-summary">
    <reading-goal-ring :percent="progress.percentage" :complete="progress.percentage >= 100" :size="44" />
    <span class="tracker-summary__text">
      <span class="tracker-summary__title">{{ trackerTitle() }}</span>
      <span class="tracker-summary__meta">{{ meta }}</span>
    </span>
    <caret-right-icon class="tracker-summary__caret" aria-hidden="true" />
  </NuxtLink>
</template>

<script setup lang="ts">
import { useReadingPlanText } from '~/composables/useReadingPlanText';
import { computeBibleProgress } from '@mybiblelog/shared';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import ReadingGoalRing from '~/components/goals/ReadingGoalRing.vue';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';

const { t, n } = useI18n();
const localePath = useLocalePath();
const formatDate = useLocalizedDate();
const { trackerTitle } = useReadingPlanText();
const logEntriesStore = useLogEntriesStore();
const userSettingsStore = useUserSettingsStore();

const progress = computed(() => computeBibleProgress(logEntriesStore.currentLogEntries, {
  includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
}));

const meta = computed(() => {
  const { lookBackDate, dailyVerseCountGoal } = userSettingsStore.settings;
  const pace = t('daily_goal', { count: n(dailyVerseCountGoal, 'grouped') });
  return lookBackDate ? `${t('since', { date: formatDate(lookBackDate) })} · ${pace}` : pace;
});
</script>

<style scoped>
.tracker-summary {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  color: var(--mbl-text-body);
  text-decoration: none;
}

.tracker-summary:hover {
  box-shadow: var(--mbl-shadow-card-hover);
}

.tracker-summary__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.tracker-summary__title {
  color: var(--mbl-text-strong);
  font-weight: 600;
}

.tracker-summary__meta {
  color: var(--mbl-text-muted);
  font-size: 0.85rem;
}

.tracker-summary__caret {
  color: var(--mbl-text-muted);
}
</style>

<i18n lang="json">
{
  "en": { "since": "Counting since {date}", "daily_goal": "{count} verses a day" },
  "de": { "since": "Gezählt seit {date}", "daily_goal": "{count} Verse pro Tag" },
  "es": { "since": "Contando desde el {date}", "daily_goal": "{count} versículos al día" },
  "fr": { "since": "Compté depuis le {date}", "daily_goal": "{count} versets par jour" },
  "ko": { "since": "{date}부터 집계", "daily_goal": "하루 {count}절" },
  "pt": { "since": "Contando desde {date}", "daily_goal": "{count} versículos por dia" },
  "uk": { "since": "Рахується з {date}", "daily_goal": "{count} віршів на день" }
}
</i18n>
