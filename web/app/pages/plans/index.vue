<template>
  <main class="content-column">
    <NuxtLink class="plans-page__back" :to="localePath('goals')">
      <caret-left-icon fill="currentColor" /> {{ t('my_reading') }}
    </NuxtLink>
    <header class="page-header">
      <h1 class="mbl-title">
        {{ t('reading_plans') }}
      </h1>
    </header>
    <p class="plans-page__intro">
      {{ t('intro') }}
    </p>

    <div class="plans-page__list" role="list" data-testid="plan-catalogue">
      <NuxtLink
        v-for="plan in plans"
        :key="plan.id"
        role="listitem"
        class="mbl-card plans-page__plan"
        :to="localePath({ name: 'plans-id', params: { id: plan.id } })"
        data-testid="plan-catalogue-item"
        :data-plan-id="plan.id"
      >
        <span class="plans-page__plan-head">
          <span class="plans-page__plan-title">{{ planTitle(plan.id) }}</span>
          <span v-if="enrolledIds.has(plan.id)" class="plans-page__enrolled" data-testid="plan-enrolled-badge">
            {{ t('enrolled') }}
          </span>
        </span>
        <span class="plans-page__plan-description">{{ planDescription(plan.id) }}</span>
        <plan-facts :plan="plan" />
      </NuxtLink>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useReadingPlanText } from '~/composables/useReadingPlanText';
import { READING_PLANS } from '@mybiblelog/shared';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import PlanFacts from '~/components/plans/PlanFacts.vue';
import { useAppInitStore } from '~/stores/app-init';
import { useReadingPlansStore } from '~/stores/reading-plans';

definePageMeta({ middleware: ['auth'] });

const { t } = useI18n();
const localePath = useLocalePath();
const { planTitle, planDescription } = useReadingPlanText();
const readingPlansStore = useReadingPlansStore();

useHead({ title: () => t('reading_plans'), meta: [{ name: 'robots', content: 'noindex' }] });

const plans = READING_PLANS;
const enrolledIds = computed(() => new Set(readingPlansStore.sections.current.map(e => e.plan.id)));

onMounted(() => useAppInitStore().loadUserData());
</script>

<style scoped>
.plans-page__back {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-3xs);
  margin-bottom: var(--mbl-space-sm);
  color: var(--mbl-text-muted);
  font-size: 0.9rem;
  text-decoration: none;
}

.plans-page__back:hover {
  color: var(--mbl-text-strong);
}

.plans-page__intro {
  color: var(--mbl-text-body);
}

.plans-page__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: var(--mbl-space-sm);
}

.plans-page__plan {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
  padding: var(--mbl-space-md);
  color: var(--mbl-text-body);
  text-decoration: none;
}

.plans-page__plan:hover {
  box-shadow: var(--mbl-shadow-card-hover);
}

.plans-page__plan-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--mbl-space-xs);
}

.plans-page__plan-title {
  color: var(--mbl-text-strong);
  font-weight: 700;
}

.plans-page__plan-description {
  font-size: 0.9rem;
}

.plans-page__enrolled {
  flex: none;
  padding: 0 var(--mbl-space-xs);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-message-success-bg);
  color: var(--mbl-message-success-fg);
  font-size: 0.75rem;
  font-weight: 600;
}
</style>

<i18n lang="json">
{
  "en": {
    "my_reading": "My Reading",
    "reading_plans": "Reading Plans",
    "intro": "A plan gives you a set reading for each day. Start one, and today's reading shows up on your Today page.",
    "enrolled": "In progress"
  },
  "de": {
    "my_reading": "Meine Lesepläne",
    "reading_plans": "Lesepläne",
    "intro": "Ein Plan gibt Ihnen für jeden Tag eine feste Lesung vor. Starten Sie einen, und die heutige Lesung erscheint auf Ihrer Heute-Seite.",
    "enrolled": "Läuft"
  },
  "es": {
    "my_reading": "Mi lectura",
    "reading_plans": "Planes de lectura",
    "intro": "Un plan te da una lectura fija para cada día. Empieza uno y la lectura de hoy aparecerá en tu página de Hoy.",
    "enrolled": "En curso"
  },
  "fr": {
    "my_reading": "Ma lecture",
    "reading_plans": "Plans de lecture",
    "intro": "Un plan vous donne une lecture prévue pour chaque jour. Commencez-en un, et la lecture du jour apparaîtra sur votre page Aujourd'hui.",
    "enrolled": "En cours"
  },
  "ko": {
    "my_reading": "내 읽기",
    "reading_plans": "읽기 계획",
    "intro": "계획은 매일 읽을 분량을 정해 줍니다. 계획을 시작하면 오늘 읽을 분량이 오늘 페이지에 나타납니다.",
    "enrolled": "진행 중"
  },
  "pt": {
    "my_reading": "Minha leitura",
    "reading_plans": "Planos de leitura",
    "intro": "Um plano define uma leitura para cada dia. Comece um e a leitura de hoje aparecerá na sua página Hoje.",
    "enrolled": "Em andamento"
  },
  "uk": {
    "my_reading": "Моє читання",
    "reading_plans": "Плани читання",
    "intro": "План задає читання на кожен день. Почніть план, і сьогоднішнє читання з'явиться на сторінці «Сьогодні».",
    "enrolled": "Триває"
  }
}
</i18n>
