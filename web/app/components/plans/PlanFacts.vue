<template>
  <span class="plan-facts">
    <span>{{ t('days', { count: plan.durationDays }, plan.durationDays) }}</span>
    <span>{{ t('chapters', { count: n(chapters, 'grouped') }, chapters) }}</span>
    <span>{{ t('per_day', { count: n(versesPerDay, 'grouped') }, versesPerDay) }}</span>
  </span>
</template>

<script setup lang="ts">
import { getPlanChapterCount, getPlanTotalVerses, type ReadingPlanDefinition } from '@mybiblelog/shared';

const props = defineProps<{ plan: ReadingPlanDefinition }>();

const { t, n } = useI18n();

const chapters = computed(() => getPlanChapterCount(props.plan));
const versesPerDay = computed(() => Math.round(getPlanTotalVerses(props.plan) / props.plan.durationDays));
</script>

<style scoped>
.plan-facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-2xs);
}

.plan-facts > span {
  padding: var(--mbl-space-3xs) var(--mbl-space-xs);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-bg-muted);
  color: var(--mbl-text-body);
  font-size: 0.8rem;
}
</style>

<i18n lang="json">
{
  "en": {
    "days": "{count} day | {count} days",
    "chapters": "{count} chapter | {count} chapters",
    "per_day": "~{count} verse a day | ~{count} verses a day"
  },
  "de": {
    "days": "{count} Tag | {count} Tage",
    "chapters": "{count} Kapitel | {count} Kapitel",
    "per_day": "~{count} Vers pro Tag | ~{count} Verse pro Tag"
  },
  "es": {
    "days": "{count} día | {count} días",
    "chapters": "{count} capítulo | {count} capítulos",
    "per_day": "~{count} versículo al día | ~{count} versículos al día"
  },
  "fr": {
    "days": "{count} jour | {count} jours",
    "chapters": "{count} chapitre | {count} chapitres",
    "per_day": "~{count} verset par jour | ~{count} versets par jour"
  },
  "ko": {
    "days": "{count}일",
    "chapters": "{count}장",
    "per_day": "하루 약 {count}절"
  },
  "pt": {
    "days": "{count} dia | {count} dias",
    "chapters": "{count} capítulo | {count} capítulos",
    "per_day": "~{count} versículo por dia | ~{count} versículos por dia"
  },
  "uk": {
    "days": "{count} день | {count} дні | {count} днів",
    "chapters": "{count} розділ | {count} розділи | {count} розділів",
    "per_day": "~{count} вірш на день | ~{count} вірші на день | ~{count} віршів на день"
  }
}
</i18n>
