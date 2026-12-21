<template>
  <main class="content-column">
    <NuxtLink class="plan-detail__back" :to="localePath('plans')">
      <caret-left-icon fill="currentColor" /> {{ t('reading_plans') }}
    </NuxtLink>

    <div v-if="!plan" class="mbl-empty-state" data-testid="plan-not-found">
      <p>{{ t('not_found') }}</p>
    </div>
    <template v-else>
      <header class="page-header">
        <h1 class="mbl-title mbl-title--3" data-testid="plan-detail-title">
          {{ planTitle(plan.id) }}
        </h1>
      </header>

      <skeleton-loader v-if="!readingPlansStore.isLoaded" :count="2" />

      <section v-else-if="entry" class="mbl-box plan-detail__hero" data-testid="plan-detail-enrolled">
        <reading-goal-ring :percent="entry.progress.percent" :complete="entry.progress.isComplete" :size="96" />
        <div class="plan-detail__hero-text">
          <reading-goal-status v-if="!entry.progress.isComplete" :goal="entry.enrollment" :progress="entry.progress" />
          <p class="plan-detail__headline" data-testid="plan-detail-headline">
            {{ headline }}
          </p>
          <p class="plan-detail__meta">
            {{ t('counting_since', { date: formatDate(entry.enrollment.startDate) }) }}
            · {{ t('ends', { date: formatDate(getPlanEndDate(plan, entry.enrollment.startDate)) }) }}
          </p>
          <div class="mbl-button-group plan-detail__actions">
            <button type="button" class="mbl-button" :disabled="busy" data-testid="plan-restart" @click="restart">
              {{ t('restart') }}
            </button>
            <button type="button" class="mbl-button mbl-button--danger" :disabled="busy" data-testid="plan-leave" @click="leave">
              {{ t('leave') }}
            </button>
          </div>
        </div>
      </section>

      <section v-else class="mbl-box plan-detail__start" data-testid="plan-detail-start">
        <p>{{ planDescription(plan.id) }}</p>
        <plan-facts :plan="plan" />
        <div class="plan-detail__start-form">
          <label class="mbl-label" for="plan-start-date">{{ t('start_date') }}</label>
          <input
            id="plan-start-date"
            v-model="startDate"
            class="mbl-input"
            type="date"
            data-testid="plan-start-date"
          >
          <button
            type="button"
            class="mbl-button mbl-button--primary"
            :disabled="busy || !startDate"
            data-testid="plan-start"
            @click="start"
          >
            {{ t('start') }}
          </button>
        </div>
      </section>

      <section class="mbl-box plan-detail__schedule">
        <h2 class="mbl-title mbl-title--5">
          {{ t('schedule') }}
        </h2>
        <ol class="plan-detail__days" data-testid="plan-detail-days">
          <li
            v-for="(day, index) in plan.days"
            :key="index"
            class="plan-detail__day"
            :class="{
              'plan-detail__day--done': isDayDone(index),
              'plan-detail__day--current': isCurrentDay(index),
            }"
            data-testid="plan-day"
            :data-day="index + 1"
            :data-done="isDayDone(index) || undefined"
          >
            <span class="plan-detail__day-mark" role="img" :aria-label="isDayDone(index) ? t('day_done') : undefined">
              <checkmark-icon v-if="isDayDone(index)" width="12px" height="12px" stroke="currentColor" />
            </span>
            <span class="plan-detail__day-number">{{ t('day', { day: index + 1 }) }}</span>
            <span class="plan-detail__day-passages">{{ dayLabel(day) }}</span>
            <span v-if="scheduledDate(index)" class="plan-detail__day-date">{{ scheduledDate(index) }}</span>
            <button
              v-if="isCurrentDay(index)"
              type="button"
              class="mbl-button mbl-button--sm mbl-button--primary"
              :disabled="busy"
              data-testid="plan-day-log"
              @click="logDay(day)"
            >
              {{ t('log') }}
            </button>
          </li>
        </ol>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import { useReadingPlanText } from '~/composables/useReadingPlanText';
import dayjs from 'dayjs';
import {
  Bible,
  getItemVersesRead,
  getPlanItemVerseCount,
  getPlanEndDate,
  getReadingPlan,
  type PlanDay,
} from '@mybiblelog/shared';
import ReadingGoalRing from '~/components/goals/ReadingGoalRing.vue';
import ReadingGoalStatus from '~/components/goals/ReadingGoalStatus.vue';
import PlanFacts from '~/components/plans/PlanFacts.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import { useAppInitStore } from '~/stores/app-init';
import { useDialogStore } from '~/stores/dialog';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useReadingPlansStore } from '~/stores/reading-plans';
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth'] });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const route = useRoute();
const formatDate = useLocalizedDate();
const { planTitle, planDescription } = useReadingPlanText();
const readingPlansStore = useReadingPlansStore();
const logEntriesStore = useLogEntriesStore();
const toastStore = useToastStore();

const today = dayjs().format('YYYY-MM-DD');

const plan = computed(() => getReadingPlan(String(route.params.id)));
const entry = computed(() => {
  const enrollment = plan.value && readingPlansStore.enrollmentForPlan(plan.value.id);
  return enrollment ? readingPlansStore.withProgress.find(e => e.enrollment.id === enrollment.id) : undefined;
});

const startDate = ref(today);
const busy = ref(false);

useHead({
  title: () => (plan.value ? planTitle(plan.value.id) : t('reading_plans')),
  meta: [{ name: 'robots', content: 'noindex' }],
});

const headline = computed(() => {
  const p = entry.value?.progress;
  if (!p) { return ''; }
  if (p.isComplete) { return t('completed_on', { date: formatDate(p.completedDate!, 'LL') }); }
  if (p.status === 'upcoming') { return t('starts_on', { date: formatDate(entry.value!.enrollment.startDate, 'LL') }); }
  return t('day_of', { day: p.currentDay, total: plan.value!.durationDays });
});

const isDayDone = (index: number) => !!entry.value && index < entry.value.progress.completedDays;
const isCurrentDay = (index: number) => !!entry.value
  && !entry.value.progress.isComplete
  && entry.value.progress.status !== 'upcoming'
  && index === entry.value.progress.completedDays;

/** The completion date for done days; the scheduled date for the rest. */
const scheduledDate = (index: number) => {
  if (!entry.value) { return ''; }
  const done = entry.value.progress.dayCompletedDates[index];
  if (done) { return formatDate(done); }
  return formatDate(dayjs(entry.value.enrollment.startDate).add(index, 'day').format('YYYY-MM-DD'));
};

const dayLabel = (day: PlanDay) => day.items
  .map(item => Bible.displayVerseRange(item.startVerseId, item.endVerseId, locale.value))
  .join('; ');

const withBusy = async (action: () => Promise<unknown>, errorKey: string) => {
  busy.value = true;
  try {
    await action();
  }
  catch {
    toastStore.add({ type: 'error', text: t(errorKey) });
  }
  finally {
    busy.value = false;
  }
};

const start = () => withBusy(() => readingPlansStore.enroll(plan.value!.id, startDate.value), 'save_error');

const restart = async () => {
  const confirmed = await useDialogStore().confirm({
    title: t('restart_confirm.title'),
    message: t('restart_confirm.message'),
    confirmButtonText: t('restart'),
  });
  if (!confirmed) { return; }
  await withBusy(() => readingPlansStore.restart(entry.value!.enrollment), 'save_error');
};

const leave = async () => {
  const confirmed = await useDialogStore().confirm({
    title: t('leave_confirm.title'),
    message: t('leave_confirm.message'),
    confirmButtonText: t('leave'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  await withBusy(() => readingPlansStore.leave(entry.value!.enrollment.id), 'save_error');
};

/** Logs the parts of the day not yet read since the plan started. */
const logDay = (day: PlanDay) => withBusy(async () => {
  const since = entry.value!.enrollment.startDate;
  const entries = logEntriesStore.logEntries.filter(e => e.date >= since);
  for (const item of day.items) {
    if (getItemVersesRead(item, entries) >= getPlanItemVerseCount(item)) { continue; }
    await logEntriesStore.createLogEntry({ date: today, startVerseId: item.startVerseId, endVerseId: item.endVerseId });
  }
}, 'log_failed');

onMounted(() => useAppInitStore().loadUserData());
</script>

<style scoped>
.plan-detail__back {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-2xs);
  margin-bottom: var(--mbl-space-xs);
  color: var(--mbl-text-muted);
  font-size: 0.9rem;
  text-decoration: none;
}

.plan-detail__back:hover {
  color: var(--mbl-text-strong);
}

.plan-detail__hero {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-lg);
  margin-bottom: var(--mbl-space-md);
}

.plan-detail__hero-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--mbl-space-2xs);
  min-width: 0;
}

.plan-detail__headline {
  margin: 0;
  color: var(--mbl-text-strong);
  font-size: var(--mbl-title-4);
  font-weight: 700;
}

.plan-detail__meta {
  margin: 0;
  color: var(--mbl-text-muted);
  font-size: 0.9rem;
}

.plan-detail__actions {
  margin-top: var(--mbl-space-xs);
}

.plan-detail__start {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
  margin-bottom: var(--mbl-space-md);
}

.plan-detail__start p {
  margin: 0;
}

.plan-detail__start-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mbl-space-xs);
}

.plan-detail__start-form .mbl-input {
  width: auto;
}

.plan-detail__days {
  margin: 0;
  padding: 0;
  list-style: none;
}

.plan-detail__day {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  padding: var(--mbl-space-xs) var(--mbl-space-2xs);
  border-bottom: 1px solid var(--mbl-border);
}

.plan-detail__day:last-child {
  border-bottom: 0;
}

.plan-detail__day--current {
  border-radius: var(--mbl-radius-sm);
  background: var(--mbl-bg-muted);
}

.plan-detail__day-mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid var(--mbl-border);
  border-radius: var(--mbl-radius-circle);
}

.plan-detail__day--done .plan-detail__day-mark {
  border-color: var(--mbl-success);
  background: var(--mbl-success);
  color: var(--mbl-on-accent);
}

.plan-detail__day-number {
  flex: none;
  min-width: 4rem;
  color: var(--mbl-text-muted);
  font-size: 0.85rem;
}

.plan-detail__day-passages {
  flex: 1;
  min-width: 0;
  color: var(--mbl-text-strong);
}

.plan-detail__day--done .plan-detail__day-passages {
  color: var(--mbl-text-muted);
}

.plan-detail__day-date {
  flex: none;
  color: var(--mbl-text-muted);
  font-size: 0.8rem;
}

@media (width <= 480px) {
  .plan-detail__hero {
    flex-direction: column;
    align-items: flex-start;
  }

  .plan-detail__day-date {
    display: none;
  }
}
</style>

<i18n lang="json">
{
  "en": {
    "reading_plans": "Reading Plans",
    "not_found": "This reading plan doesn't exist.",
    "counting_since": "Counting reading since {date}",
    "ends": "ends {date}",
    "restart": "Restart from today",
    "leave": "Leave plan",
    "start_date": "Start date",
    "start": "Start plan",
    "schedule": "Schedule",
    "day": "Day {day}",
    "day_done": "Done",
    "day_of": "Day {day} of {total}",
    "log": "Log",
    "completed_on": "Finished on {date}",
    "starts_on": "Starts on {date}",
    "save_error": "Couldn't save your plan. Please try again.",
    "log_failed": "Couldn't log this reading. Please try again.",
    "restart_confirm": {
      "title": "Restart this plan?",
      "message": "The plan will start again from day 1 today. Your log entries stay as they are, but reading from before today won't count toward this plan."
    },
    "leave_confirm": {
      "title": "Leave this plan?",
      "message": "The plan will be removed from Today and My Reading. Your log entries are not deleted."
    }
  },
  "de": {
    "reading_plans": "Lesepläne",
    "not_found": "Diesen Leseplan gibt es nicht.",
    "counting_since": "Lesungen zählen seit {date}",
    "ends": "endet am {date}",
    "restart": "Ab heute neu starten",
    "leave": "Plan verlassen",
    "start_date": "Startdatum",
    "start": "Plan starten",
    "schedule": "Ablauf",
    "day": "Tag {day}",
    "day_done": "Erledigt",
    "day_of": "Tag {day} von {total}",
    "log": "Eintragen",
    "completed_on": "Abgeschlossen am {date}",
    "starts_on": "Beginnt am {date}",
    "save_error": "Ihr Plan konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.",
    "log_failed": "Diese Lesung konnte nicht eingetragen werden. Bitte versuchen Sie es erneut.",
    "restart_confirm": {
      "title": "Plan neu starten?",
      "message": "Der Plan beginnt heute wieder bei Tag 1. Ihre Einträge bleiben erhalten, aber Lesungen vor heute zählen nicht mehr für diesen Plan."
    },
    "leave_confirm": {
      "title": "Plan verlassen?",
      "message": "Der Plan wird aus „Heute“ und „Meine Lesepläne“ entfernt. Ihre Einträge werden nicht gelöscht."
    }
  },
  "es": {
    "reading_plans": "Planes de lectura",
    "not_found": "Este plan de lectura no existe.",
    "counting_since": "Contando lectura desde el {date}",
    "ends": "termina el {date}",
    "restart": "Reiniciar desde hoy",
    "leave": "Dejar el plan",
    "start_date": "Fecha de inicio",
    "start": "Empezar plan",
    "schedule": "Calendario",
    "day": "Día {day}",
    "day_done": "Hecho",
    "day_of": "Día {day} de {total}",
    "log": "Registrar",
    "completed_on": "Terminado el {date}",
    "starts_on": "Empieza el {date}",
    "save_error": "No se pudo guardar tu plan. Inténtalo de nuevo.",
    "log_failed": "No se pudo registrar esta lectura. Inténtalo de nuevo.",
    "restart_confirm": {
      "title": "¿Reiniciar este plan?",
      "message": "El plan volverá a empezar hoy desde el día 1. Tus registros no cambian, pero la lectura anterior a hoy ya no contará para este plan."
    },
    "leave_confirm": {
      "title": "¿Dejar este plan?",
      "message": "El plan se quitará de Hoy y de Mi lectura. Tus registros no se borran."
    }
  },
  "fr": {
    "reading_plans": "Plans de lecture",
    "not_found": "Ce plan de lecture n'existe pas.",
    "counting_since": "Lecture comptée depuis le {date}",
    "ends": "se termine le {date}",
    "restart": "Recommencer aujourd'hui",
    "leave": "Quitter le plan",
    "start_date": "Date de début",
    "start": "Commencer le plan",
    "schedule": "Programme",
    "day": "Jour {day}",
    "day_done": "Fait",
    "day_of": "Jour {day} sur {total}",
    "log": "Noter",
    "completed_on": "Terminé le {date}",
    "starts_on": "Commence le {date}",
    "save_error": "Impossible d'enregistrer votre plan. Veuillez réessayer.",
    "log_failed": "Impossible de noter cette lecture. Veuillez réessayer.",
    "restart_confirm": {
      "title": "Recommencer ce plan ?",
      "message": "Le plan repartira du jour 1 aujourd'hui. Vos entrées restent intactes, mais la lecture d'avant aujourd'hui ne comptera plus pour ce plan."
    },
    "leave_confirm": {
      "title": "Quitter ce plan ?",
      "message": "Le plan sera retiré d'Aujourd'hui et de Ma lecture. Vos entrées ne sont pas supprimées."
    }
  },
  "ko": {
    "reading_plans": "읽기 계획",
    "not_found": "이 읽기 계획은 존재하지 않습니다.",
    "counting_since": "{date}부터 읽은 기록을 셉니다",
    "ends": "{date} 종료",
    "restart": "오늘부터 다시 시작",
    "leave": "계획 그만두기",
    "start_date": "시작일",
    "start": "계획 시작",
    "schedule": "일정",
    "day": "{day}일차",
    "day_done": "완료",
    "day_of": "{total}일 중 {day}일차",
    "log": "기록",
    "completed_on": "{date}에 완료",
    "starts_on": "{date}에 시작",
    "save_error": "계획을 저장하지 못했습니다. 다시 시도해 주세요.",
    "log_failed": "이 읽기를 기록하지 못했습니다. 다시 시도해 주세요.",
    "restart_confirm": {
      "title": "이 계획을 다시 시작할까요?",
      "message": "계획이 오늘 1일차부터 다시 시작됩니다. 기록은 그대로 남지만 오늘 이전의 읽기는 이 계획에 포함되지 않습니다."
    },
    "leave_confirm": {
      "title": "이 계획을 그만둘까요?",
      "message": "계획이 오늘 페이지와 내 읽기에서 사라집니다. 기록은 삭제되지 않습니다."
    }
  },
  "pt": {
    "reading_plans": "Planos de leitura",
    "not_found": "Este plano de leitura não existe.",
    "counting_since": "Contando leitura desde {date}",
    "ends": "termina em {date}",
    "restart": "Recomeçar hoje",
    "leave": "Sair do plano",
    "start_date": "Data de início",
    "start": "Começar plano",
    "schedule": "Cronograma",
    "day": "Dia {day}",
    "day_done": "Feito",
    "day_of": "Dia {day} de {total}",
    "log": "Registrar",
    "completed_on": "Concluído em {date}",
    "starts_on": "Começa em {date}",
    "save_error": "Não foi possível salvar seu plano. Tente novamente.",
    "log_failed": "Não foi possível registrar esta leitura. Tente novamente.",
    "restart_confirm": {
      "title": "Recomeçar este plano?",
      "message": "O plano recomeçará hoje no dia 1. Seus registros continuam como estão, mas a leitura anterior a hoje não contará mais para este plano."
    },
    "leave_confirm": {
      "title": "Sair deste plano?",
      "message": "O plano será removido de Hoje e de Minha leitura. Seus registros não são apagados."
    }
  },
  "uk": {
    "reading_plans": "Плани читання",
    "not_found": "Такого плану читання не існує.",
    "counting_since": "Читання враховується з {date}",
    "ends": "завершується {date}",
    "restart": "Почати знову з сьогодні",
    "leave": "Покинути план",
    "start_date": "Дата початку",
    "start": "Почати план",
    "schedule": "Розклад",
    "day": "День {day}",
    "day_done": "Виконано",
    "day_of": "День {day} з {total}",
    "log": "Записати",
    "completed_on": "Завершено {date}",
    "starts_on": "Починається {date}",
    "save_error": "Не вдалося зберегти план. Спробуйте ще раз.",
    "log_failed": "Не вдалося записати це читання. Спробуйте ще раз.",
    "restart_confirm": {
      "title": "Почати план знову?",
      "message": "План почнеться сьогодні з дня 1. Ваші записи залишаться, але читання до сьогодні більше не враховуватиметься в цьому плані."
    },
    "leave_confirm": {
      "title": "Покинути план?",
      "message": "План зникне зі сторінок «Сьогодні» та «Моє читання». Ваші записи не видаляються."
    }
  }
}
</i18n>
