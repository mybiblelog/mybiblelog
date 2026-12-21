<template>
  <p class="daily-goal-hint" data-testid="daily-goal-hint">
    <svg class="daily-goal-hint__icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5M10 6.2v.1" stroke-linecap="round" />
    </svg>
    <span>
      {{ t('message', { target: n(targetVerses, 'grouped'), goal: n(dailyGoal, 'grouped') }) }}
      <NuxtLink :to="localePath('settings-reading')">{{ t('adjust') }}</NuxtLink>
    </span>
  </p>
</template>

<script setup lang="ts">
defineProps<{
  /** What today's goals and plans ask for together. */
  targetVerses: number;
  dailyGoal: number;
}>();

const { t, n } = useI18n();
const localePath = useLocalePath();
</script>

<style scoped>
.daily-goal-hint {
  display: flex;
  align-items: flex-start;
  gap: var(--mbl-space-xs);
  margin: 0;
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  border: 1px dashed var(--mbl-border-strong);
  border-radius: var(--mbl-radius-lg);
  color: var(--mbl-text-body);
  font-size: 0.875rem;
  line-height: 1.4;
}

.daily-goal-hint__icon {
  flex: none;
  width: 18px;
  height: 18px;
  color: var(--mbl-link);
}

.daily-goal-hint a {
  font-weight: 600;
  white-space: nowrap;
}
</style>

<i18n lang="json">
{
  "en": {
    "message": "Your goals and plans ask for about {target} verses today, more than your daily goal of {goal}.",
    "adjust": "Adjust daily goal"
  },
  "de": {
    "message": "Ihre Ziele und Pläne sehen heute etwa {target} Verse vor, mehr als Ihr Tagesziel von {goal}.",
    "adjust": "Tagesziel anpassen"
  },
  "es": {
    "message": "Tus metas y planes piden unos {target} versículos hoy, más que tu meta diaria de {goal}.",
    "adjust": "Ajustar meta diaria"
  },
  "fr": {
    "message": "Vos objectifs et plans demandent environ {target} versets aujourd'hui, plus que votre objectif quotidien de {goal}.",
    "adjust": "Ajuster l'objectif quotidien"
  },
  "ko": {
    "message": "오늘 목표와 계획은 약 {target}절을 요구합니다. 일일 목표 {goal}절보다 많습니다.",
    "adjust": "일일 목표 조정"
  },
  "pt": {
    "message": "Suas metas e planos pedem cerca de {target} versículos hoje, mais do que sua meta diária de {goal}.",
    "adjust": "Ajustar meta diária"
  },
  "uk": {
    "message": "Ваші цілі та плани сьогодні передбачають близько {target} віршів, більше за денну ціль у {goal}.",
    "adjust": "Змінити денну ціль"
  }
}
</i18n>
