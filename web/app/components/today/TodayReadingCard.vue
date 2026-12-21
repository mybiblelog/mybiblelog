<template>
  <article
    class="mbl-card today-card"
    :class="{ 'today-card--done': collapsed }"
    data-testid="today-reading-card"
    :data-kind="card.kind"
    :data-key="card.key"
    :data-status="card.status"
    :data-done-today="card.doneToday"
  >
    <div v-if="collapsed" class="today-card__collapsed">
      <span class="today-card__done-mark" aria-hidden="true">
        <checkmark-icon width="13px" height="13px" stroke="currentColor" />
      </span>
      <span class="today-card__collapsed-text">
        <NuxtLink class="today-card__title-link" :to="detailsTo" data-testid="today-reading-card-title">{{ title }}</NuxtLink>
        · {{ doneSummary }}
      </span>
    </div>

    <template v-else>
      <header class="today-card__header">
        <reading-goal-ring :percent="card.percent" :complete="card.status === 'complete'" :size="44" />
        <div class="today-card__heading">
          <NuxtLink class="today-card__title-link" :to="detailsTo" data-testid="today-reading-card-title">
            {{ title }}
          </NuxtLink>
          <span class="today-card__meta">
            <span v-if="badge" class="today-card__badge">{{ badge }}</span>
            {{ subtitle }}
          </span>
        </div>
        <reading-goal-status
          v-if="card.kind !== 'tracker'"
          class="today-card__status"
          :goal="statusSubject"
          :progress="statusProgress"
        />
      </header>

      <div v-if="card.kind === 'goal' && showGoalToday" class="today-card__today" data-testid="today-reading-card-today">
        <span>{{ t('today_progress', { read: n(card.progress.versesReadToday, 'grouped'), target: n(card.progress.todayTarget, 'grouped') }) }}</span>
        <completion-bar :percentage="goalTodayPercent" background-color="var(--mbl-border)" />
      </div>

      <div role="list" class="today-card__items" :data-testid="card.kind === 'tracker' ? 'reading-suggestions' : 'today-reading-items'">
        <today-reading-item
          v-for="item of card.items"
          :key="`${item.startVerseId}-${item.endVerseId}`"
          role="listitem"
          :item="item"
          :checkable="card.kind !== 'tracker' && canLog(item)"
          :busy="busy"
          :context="item.context ? suggestionContext(item.context) : ''"
          :actions="itemActions(item)"
          @log="logItems([item])"
        />
        <p v-if="!card.items.length" role="listitem" class="today-card__empty">
          {{ t('no_suggestions') }}
        </p>
      </div>

      <reading-goal-outside-canon-note
        v-if="card.kind === 'goal'"
        class="today-card__notice"
        :progress="card.progress"
        data-testid="today-reading-card-outside-canon"
      />

      <footer v-if="unreadItems.length && card.kind !== 'tracker'" class="today-card__footer">
        <button
          type="button"
          class="mbl-button mbl-button--sm"
          :disabled="busy"
          data-testid="today-reading-card-log-all"
          @click="logItems(unreadItems)"
        >
          {{ logAllLabel }}
        </button>
        <NuxtLink class="today-card__details" :to="detailsTo">
          {{ detailsLabel }}
        </NuxtLink>
      </footer>
      <footer v-else class="today-card__footer today-card__footer--end">
        <NuxtLink class="today-card__details" :to="detailsTo">
          {{ detailsLabel }}
        </NuxtLink>
      </footer>
    </template>
  </article>
</template>

<script setup lang="ts">
import { useReadingPlanText } from '~/composables/useReadingPlanText';
import dayjs from 'dayjs';
import { Bible, type TodayCard, type TodayItem } from '@mybiblelog/shared';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import CompletionBar from '~/components/ui/CompletionBar.vue';
import ReadingGoalRing from '~/components/goals/ReadingGoalRing.vue';
import ReadingGoalOutsideCanonNote from '~/components/goals/ReadingGoalOutsideCanonNote.vue';
import ReadingGoalStatus from '~/components/goals/ReadingGoalStatus.vue';
import TodayReadingItem from '~/components/today/TodayReadingItem.vue';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useToastStore } from '~/stores/toast';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = defineProps<{ card: TodayCard }>();

const { t, n, locale } = useI18n();
const localePath = useLocalePath();
const formatDate = useLocalizedDate();
const { planTitle, trackerTitle, suggestionContext } = useReadingPlanText();
const { openPassageInBible } = useOpenInBible();
const logEntriesStore = useLogEntriesStore();
const logEntryEditorStore = useLogEntryEditorStore();
const toastStore = useToastStore();
const userSettingsStore = useUserSettingsStore();

const busy = ref(false);

/** The tracker never collapses: it's the place to find something more to read. */
const collapsed = computed(() => props.card.doneToday && props.card.kind !== 'tracker');

const title = computed(() => {
  switch (props.card.kind) {
  case 'goal': return props.card.goal.title;
  case 'plan': return planTitle(props.card.plan.id);
  default: return trackerTitle();
  }
});

const badge = computed(() => {
  switch (props.card.kind) {
  case 'goal': return t('goal');
  case 'plan': return t('plan');
  default: return '';
  }
});

const subtitle = computed(() => {
  const card = props.card;
  if (card.kind === 'plan') {
    return t('day_of', { day: card.day, total: card.plan.durationDays });
  }
  if (card.kind === 'goal') {
    return card.progress.status === 'overdue' ? '' : t('days_left', { count: card.progress.daysLeft }, card.progress.daysLeft);
  }
  const since = userSettingsStore.settings.lookBackDate;
  return since ? t('counting_since', { date: formatDate(since) }) : t('all_reading');
});

/** ReadingGoalStatus reads a start date and active flag from the goal or the enrollment. */
const statusSubject = computed(() => {
  const card = props.card;
  if (card.kind === 'goal') { return card.goal; }
  if (card.kind === 'plan') { return card.enrollment; }
  return { startDate: '', active: true };
});

const statusProgress = computed(() => (props.card.kind === 'tracker'
  ? { status: 'on_track' as const, scheduleDays: 0 }
  : props.card.progress));

const showGoalToday = computed(() => props.card.kind === 'goal' &&
  ['on_track', 'ahead', 'behind'].includes(props.card.progress.status) && props.card.progress.todayTarget > 0);

const goalTodayPercent = computed(() => {
  if (props.card.kind !== 'goal') { return 0; }
  const { versesReadToday, todayTarget } = props.card.progress;
  return Math.min(100, (versesReadToday / Math.max(1, todayTarget)) * 100);
});

const doneSummary = computed(() => {
  const card = props.card;
  if (card.kind === 'plan') {
    if (card.progress.isComplete) { return t('plan_finished'); }
    return t('plan_day_done', { day: card.day, next: card.progress.currentDay });
  }
  if (card.kind === 'goal' && card.progress.isComplete) { return t('goal_finished'); }
  return t('done_today');
});

const detailsTo = computed(() => {
  const card = props.card;
  if (card.kind === 'goal') { return localePath({ name: 'goals-id', params: { id: card.goal.id } }); }
  if (card.kind === 'plan') { return localePath({ name: 'plans-id', params: { id: card.plan.id } }); }
  return localePath('progress');
});

const detailsLabel = computed(() => ({
  goal: t('goal_details'),
  plan: t('plan_details'),
  tracker: t('tracker_details'),
})[props.card.kind]);

// The log entry form only offers books in the reader's canon, so a passage
// outside it can be shown but not logged from here.
const canLog = (item: TodayItem) => userSettingsStore.settings.includeDeuterocanonical
  || !Bible.isDeuterocanonical(Bible.parseVerseId(item.startVerseId).book);

const unreadItems = computed(() => props.card.items.filter(item => !item.read && canLog(item)));

const logAllLabel = computed(() => {
  const items = unreadItems.value;
  if (items.length === 1) {
    return t('log_passage', { passage: Bible.displayVerseRange(items[0]!.startVerseId, items[0]!.endVerseId, locale.value) });
  }
  return items.length === 2 ? t('log_both') : t('log_all');
});

/** Logs each item as its own entry dated today, so achievements and stats work as for any entry. */
async function logItems(items: TodayItem[]) {
  if (busy.value || !items.length) { return; }
  busy.value = true;
  const date = dayjs().format('YYYY-MM-DD');
  try {
    for (const item of items) {
      await logEntriesStore.createLogEntry({ date, startVerseId: item.startVerseId, endVerseId: item.endVerseId });
    }
  }
  catch {
    toastStore.add({ type: 'error', text: t('log_failed') });
  }
  finally {
    busy.value = false;
  }
}

const itemActions = (item: TodayItem) => [
  { label: t('open_bible'), callback: () => openPassageInBible(item) },
  ...!canLog(item) ? [] : [{
    label: t('log_reading'),
    callback: () => logEntryEditorStore.openEditor({
      id: null,
      date: dayjs().format('YYYY-MM-DD'),
      startVerseId: item.startVerseId,
      endVerseId: item.endVerseId,
    }),
  }],
];
</script>

<style scoped>
.today-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

.today-card__notice {
  padding: 0 var(--mbl-space-md) var(--mbl-space-xs);
}

.today-card__header {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  border-bottom: 1px solid var(--mbl-border-soft);
}

.today-card__heading {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.today-card__title-link {
  overflow-wrap: anywhere;
  color: var(--mbl-text-strong);
  font-weight: 700;
  text-decoration: none;
}

.today-card__title-link:hover {
  color: var(--mbl-link);
}

.today-card__meta {
  color: var(--mbl-text-muted);
  font-size: 0.85rem;
}

.today-card__badge {
  margin-right: var(--mbl-space-2xs);
  padding: 0 var(--mbl-space-xs);
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-pill);
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.today-card__today {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-2xs);
  padding: var(--mbl-space-sm) var(--mbl-space-md) 0;
  color: var(--mbl-text-body);
  font-size: 0.85rem;
}

.today-card__today :deep(.completion-bar--container) {
  height: 6px;
  border-radius: var(--mbl-radius-pill);
}

.today-card__empty {
  margin: 0;
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  color: var(--mbl-text-muted);
}

.today-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-xs) var(--mbl-space-md) var(--mbl-space-sm);
  border-top: 1px solid var(--mbl-border-soft);
}

.today-card__footer--end {
  justify-content: flex-end;
}

.today-card__details {
  font-size: 0.85rem;
}

.today-card__collapsed {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  color: var(--mbl-text-body);
}

.today-card__done-mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: var(--mbl-radius-circle);
  background: var(--mbl-success);
  color: var(--mbl-on-accent);
}

@mixin mbl-mobile {
  .today-card__header {
    flex-wrap: wrap;
  }

  /* The status pill drops below the title instead of squeezing it. */
  .today-card__heading {
    flex-basis: calc(100% - 44px - var(--mbl-space-sm));
  }

  .today-card__status {
    margin-left: calc(44px + var(--mbl-space-sm));
  }
}
</style>

<i18n lang="json">
{
  "en": {
    "goal": "Goal",
    "plan": "Plan",
    "day_of": "Day {day} of {total}",
    "days_left": "{count} day left | {count} days left",
    "counting_since": "Counting since {date}",
    "all_reading": "All your reading",
    "today_progress": "Today: {read} of {target} verses",
    "log_passage": "Log {passage}",
    "log_both": "Log both",
    "log_all": "Log all",
    "log_failed": "The reading could not be logged",
    "goal_details": "Goal details",
    "plan_details": "Plan details",
    "tracker_details": "Progress",
    "done_today": "done for today",
    "plan_day_done": "Day {day} done, day {next} next",
    "plan_finished": "plan finished!",
    "goal_finished": "goal finished!",
    "no_suggestions": "No suggestions right now",
    "open_bible": "Open Bible",
    "log_reading": "Log Reading"
  },
  "de": {
    "goal": "Ziel",
    "plan": "Plan",
    "day_of": "Tag {day} von {total}",
    "days_left": "Noch {count} Tag | Noch {count} Tage",
    "counting_since": "Gezählt seit {date}",
    "all_reading": "Ihr gesamtes Lesen",
    "today_progress": "Heute: {read} von {target} Versen",
    "log_passage": "{passage} eintragen",
    "log_both": "Beide eintragen",
    "log_all": "Alle eintragen",
    "log_failed": "Die Lesung konnte nicht eingetragen werden",
    "goal_details": "Zieldetails",
    "plan_details": "Plandetails",
    "tracker_details": "Fortschritt",
    "done_today": "für heute erledigt",
    "plan_day_done": "Tag {day} erledigt, als Nächstes Tag {next}",
    "plan_finished": "Plan abgeschlossen!",
    "goal_finished": "Ziel erreicht!",
    "no_suggestions": "Gerade keine Vorschläge",
    "open_bible": "Bibel öffnen",
    "log_reading": "Lesung eintragen"
  },
  "es": {
    "goal": "Meta",
    "plan": "Plan",
    "day_of": "Día {day} de {total}",
    "days_left": "Queda {count} día | Quedan {count} días",
    "counting_since": "Contando desde el {date}",
    "all_reading": "Toda tu lectura",
    "today_progress": "Hoy: {read} de {target} versículos",
    "log_passage": "Registrar {passage}",
    "log_both": "Registrar ambos",
    "log_all": "Registrar todo",
    "log_failed": "No se pudo registrar la lectura",
    "goal_details": "Detalles de la meta",
    "plan_details": "Detalles del plan",
    "tracker_details": "Progreso",
    "done_today": "listo por hoy",
    "plan_day_done": "Día {day} listo, sigue el día {next}",
    "plan_finished": "¡plan terminado!",
    "goal_finished": "¡meta cumplida!",
    "no_suggestions": "No hay sugerencias por ahora",
    "open_bible": "Abrir en la Biblia",
    "log_reading": "Registrar lectura"
  },
  "fr": {
    "goal": "Objectif",
    "plan": "Plan",
    "day_of": "Jour {day} sur {total}",
    "days_left": "{count} jour restant | {count} jours restants",
    "counting_since": "Compté depuis le {date}",
    "all_reading": "Toute votre lecture",
    "today_progress": "Aujourd'hui : {read} versets sur {target}",
    "log_passage": "Noter {passage}",
    "log_both": "Noter les deux",
    "log_all": "Tout noter",
    "log_failed": "La lecture n'a pas pu être notée",
    "goal_details": "Détails de l'objectif",
    "plan_details": "Détails du plan",
    "tracker_details": "Progrès",
    "done_today": "terminé pour aujourd'hui",
    "plan_day_done": "Jour {day} terminé, ensuite le jour {next}",
    "plan_finished": "plan terminé !",
    "goal_finished": "objectif atteint !",
    "no_suggestions": "Aucune suggestion pour le moment",
    "open_bible": "Ouvrir dans la Bible",
    "log_reading": "Noter la lecture"
  },
  "ko": {
    "goal": "목표",
    "plan": "계획",
    "day_of": "{total}일 중 {day}일째",
    "days_left": "{count}일 남음",
    "counting_since": "{date}부터 집계",
    "all_reading": "모든 읽기 기록",
    "today_progress": "오늘: {target}절 중 {read}절",
    "log_passage": "{passage} 기록",
    "log_both": "둘 다 기록",
    "log_all": "모두 기록",
    "log_failed": "읽기를 기록하지 못했습니다",
    "goal_details": "목표 세부 정보",
    "plan_details": "계획 세부 정보",
    "tracker_details": "진행 상황",
    "done_today": "오늘 완료",
    "plan_day_done": "{day}일째 완료, 다음은 {next}일째",
    "plan_finished": "계획 완료!",
    "goal_finished": "목표 달성!",
    "no_suggestions": "지금은 제안이 없습니다",
    "open_bible": "성경 열기",
    "log_reading": "읽기 기록"
  },
  "pt": {
    "goal": "Meta",
    "plan": "Plano",
    "day_of": "Dia {day} de {total}",
    "days_left": "Falta {count} dia | Faltam {count} dias",
    "counting_since": "Contando desde {date}",
    "all_reading": "Toda a sua leitura",
    "today_progress": "Hoje: {read} de {target} versículos",
    "log_passage": "Registrar {passage}",
    "log_both": "Registrar ambos",
    "log_all": "Registrar tudo",
    "log_failed": "Não foi possível registrar a leitura",
    "goal_details": "Detalhes da meta",
    "plan_details": "Detalhes do plano",
    "tracker_details": "Progresso",
    "done_today": "concluído por hoje",
    "plan_day_done": "Dia {day} concluído, próximo é o dia {next}",
    "plan_finished": "plano concluído!",
    "goal_finished": "meta alcançada!",
    "no_suggestions": "Nenhuma sugestão no momento",
    "open_bible": "Ler na Bíblia",
    "log_reading": "Registrar leitura"
  },
  "uk": {
    "goal": "Ціль",
    "plan": "План",
    "day_of": "День {day} з {total}",
    "days_left": "Залишився {count} день | Залишилося {count} дні | Залишилося {count} днів",
    "counting_since": "Рахується з {date}",
    "all_reading": "Усе ваше читання",
    "today_progress": "Сьогодні: {read} з {target} віршів",
    "log_passage": "Записати {passage}",
    "log_both": "Записати обидва",
    "log_all": "Записати все",
    "log_failed": "Не вдалося записати читання",
    "goal_details": "Деталі цілі",
    "plan_details": "Деталі плану",
    "tracker_details": "Прогрес",
    "done_today": "на сьогодні виконано",
    "plan_day_done": "День {day} виконано, далі день {next}",
    "plan_finished": "план завершено!",
    "goal_finished": "ціль досягнуто!",
    "no_suggestions": "Зараз немає пропозицій",
    "open_bible": "Читати в Біблії",
    "log_reading": "Записати читання"
  }
}
</i18n>
