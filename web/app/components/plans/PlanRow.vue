<template>
  <NuxtLink
    class="mbl-card plan-row"
    :to="localePath({ name: 'plans-id', params: { id: entry.plan.id } })"
    data-testid="plan-row"
    :data-plan-id="entry.plan.id"
  >
    <reading-goal-ring :percent="entry.progress.percent" :complete="entry.progress.isComplete" :size="40" />
    <span class="plan-row__text">
      <span class="plan-row__title">{{ planTitle(entry.plan.id) }}</span>
      <span class="plan-row__meta">{{ meta }}</span>
    </span>
    <reading-goal-status v-if="!entry.progress.isComplete" :goal="entry.enrollment" :progress="entry.progress" />
  </NuxtLink>
</template>

<script setup lang="ts">
import { useReadingPlanText } from '~/composables/useReadingPlanText';
import ReadingGoalRing from '~/components/goals/ReadingGoalRing.vue';
import ReadingGoalStatus from '~/components/goals/ReadingGoalStatus.vue';
import type { EnrollmentWithProgress } from '~/stores/reading-plans';

const props = defineProps<{ entry: EnrollmentWithProgress }>();

const { t } = useI18n();
const localePath = useLocalePath();
const formatDate = useLocalizedDate();
const { planTitle } = useReadingPlanText();

const meta = computed(() => {
  const { progress, plan } = props.entry;
  if (progress.isComplete) {
    return t('finished', { date: formatDate(progress.completedDate!) });
  }
  return t('day_of', { day: progress.currentDay, total: plan.durationDays });
});
</script>

<style scoped>
.plan-row {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  color: var(--mbl-text-body);
  text-decoration: none;
}

.plan-row:hover {
  box-shadow: var(--mbl-shadow-card-hover);
}

.plan-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.plan-row__title {
  overflow: hidden;
  color: var(--mbl-text-strong);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-row__meta {
  color: var(--mbl-text-muted);
  font-size: 0.85rem;
}
</style>

<i18n lang="json">
{
  "en": { "day_of": "Day {day} of {total}", "finished": "Finished {date}" },
  "de": { "day_of": "Tag {day} von {total}", "finished": "Abgeschlossen am {date}" },
  "es": { "day_of": "Día {day} de {total}", "finished": "Terminado el {date}" },
  "fr": { "day_of": "Jour {day} sur {total}", "finished": "Terminé le {date}" },
  "ko": { "day_of": "{total}일 중 {day}일째", "finished": "{date} 완료" },
  "pt": { "day_of": "Dia {day} de {total}", "finished": "Concluído em {date}" },
  "uk": { "day_of": "День {day} з {total}", "finished": "Завершено {date}" }
}
</i18n>
