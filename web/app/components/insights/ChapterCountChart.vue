<template>
  <div class="chapters mbl-box">
    <div class="chapters__stats">
      <div class="chapters__stat" data-testid="chapters-stat-today">
        <div class="chapters__stat-value">
          {{ todayCount }}
        </div>
        <div class="chapters__stat-label">
          {{ t('today') }}
        </div>
      </div>
      <div class="chapters__stat" data-testid="chapters-stat-week">
        <div class="chapters__stat-value">
          {{ thisWeekCount }}
        </div>
        <div class="chapters__stat-label">
          {{ t('this_week') }}
        </div>
      </div>
      <div class="chapters__stat" data-testid="chapters-stat-average">
        <div class="chapters__stat-value">
          {{ formatAverage(average) }}
        </div>
        <div class="chapters__stat-label">
          {{ view === 'daily' ? t('daily_average', { count: DAYS }) : t('weekly_average', { count: WEEKS }) }}
        </div>
      </div>
    </div>

    <div class="chapters__controls">
      <label class="mbl-label" for="chapters-view">{{ t('view') }}</label>
      <div class="mbl-select mbl-select--sm">
        <select id="chapters-view" v-model="view">
          <option value="daily">
            {{ t('view_daily', { count: DAYS }) }}
          </option>
          <option value="weekly">
            {{ t('view_weekly', { count: WEEKS }) }}
          </option>
        </select>
      </div>
    </div>

    <svg
      class="chapters__svg"
      :viewBox="`0 0 ${width} ${height}`"
      role="img"
      :aria-label="t(view === 'daily' ? 'chart_label_daily' : 'chart_label_weekly')"
    >
      <line
        v-for="tick in geometry.yTicks"
        :key="`g-${tick.value}`"
        class="chapters__gridline"
        :x1="padLeft"
        :y1="tick.y"
        :x2="width - padRight"
        :y2="tick.y"
      />
      <text
        v-for="tick in geometry.yTicks"
        :key="`t-${tick.value}`"
        class="chapters__axis-text"
        :x="padLeft - 6"
        :y="tick.y + 3"
        text-anchor="end"
      >
        {{ tick.value }}
      </text>

      <g v-for="bar in bars" :key="bar.date">
        <!-- A full-height hit area so even zero-count slots show a tooltip. -->
        <rect class="chapters__hit" :x="bar.x" :y="padTop" :width="bar.width" :height="geometry.baseY - padTop">
          <title>{{ bar.title }}</title>
        </rect>
        <rect
          v-if="bar.height > 0"
          class="chapters__bar"
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
          rx="2"
        />
      </g>

      <text class="chapters__axis-text" :x="padLeft" :y="height - 4" text-anchor="start">
        {{ firstLabel }}
      </text>
      <text class="chapters__axis-text" :x="width - padRight" :y="height - 4" text-anchor="end">
        {{ lastLabel }}
      </text>
    </svg>

    <p class="chapters__note">
      {{ t('note') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import {
  DEFAULT_CHART_DIMENSIONS,
  buildBarChartGeometry,
  computeDailyChapterSeries,
  computeWeeklyChapterSeries,
  type InsightsLogEntry,
} from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

dayjs.extend(localizedFormat);

const DAYS = 30;
const WEEKS = 12;

const props = defineProps({
  entries: {
    type: Array,
    default: () => [],
  },
});

const { locale, t } = useI18n();
const userSettingsStore = useUserSettingsStore();

const { width, height, padLeft, padRight, padTop } = DEFAULT_CHART_DIMENSIONS;

const view = ref<'daily' | 'weekly'>('daily');

const canonOptions = computed(() => ({
  includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
}));

const dailySeries = computed(() => computeDailyChapterSeries(
  props.entries as InsightsLogEntry[],
  DAYS,
  undefined,
  canonOptions.value,
));

const weeklySeries = computed(() => computeWeeklyChapterSeries(
  props.entries as InsightsLogEntry[],
  WEEKS,
  undefined,
  canonOptions.value,
));

const todayCount = computed(() => dailySeries.value[dailySeries.value.length - 1]?.count ?? 0);
const thisWeekCount = computed(() => weeklySeries.value[weeklySeries.value.length - 1]?.count ?? 0);

const sum = (points: ReadonlyArray<{ count: number }>) => points.reduce((acc, p) => acc + p.count, 0);
const average = computed(() => (view.value === 'daily'
  ? sum(dailySeries.value) / DAYS
  : sum(weeklySeries.value) / WEEKS));

const formatAverage = (n: number) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(n);

const formatDate = (date: string, format: string) => dayjs(date).locale(locale.value).format(format);

const chartSeries = computed(() => (view.value === 'daily'
  ? dailySeries.value.map(p => ({ date: p.date, count: p.count }))
  : weeklySeries.value.map(p => ({ date: p.weekStart, count: p.count }))));

const geometry = computed(() => buildBarChartGeometry(chartSeries.value));

const bars = computed(() => geometry.value.bars.map(bar => ({
  ...bar,
  title: view.value === 'daily'
    ? `${t('chapters', { count: bar.count })} — ${formatDate(bar.date, 'LL')}`
    : `${t('chapters', { count: bar.count })} — ${t('week_of', { date: formatDate(bar.date, 'LL') })}`,
})));

const firstLabel = computed(() => {
  const first = chartSeries.value[0];
  return first ? formatDate(first.date, 'MMM D') : '';
});

const lastLabel = computed(() => {
  const last = chartSeries.value[chartSeries.value.length - 1];
  return last ? formatDate(last.date, 'MMM D') : '';
});
</script>

<style scoped>
.chapters__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-xl);
}

.chapters__stat {
  padding: var(--mbl-space-md);
  border: 1px solid var(--mbl-border-soft);
  border-radius: var(--mbl-radius-md);
  text-align: center;
}

.chapters__stat-value {
  color: var(--mbl-text-strong);
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.2;
}

.chapters__stat-label {
  color: var(--mbl-text-muted);
  font-size: 0.875rem;
}

.chapters__controls {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-lg);
}

.chapters__svg {
  width: 100%;
  height: auto;
  overflow: visible;
}

.chapters__gridline {
  stroke: var(--mbl-border-soft);
  stroke-width: 1;
}

.chapters__axis-text {
  fill: var(--mbl-text-muted);
  font-size: 11px;
}

.chapters__hit {
  fill: transparent;
}

.chapters__bar {
  fill: var(--mbl-success);
  pointer-events: none;
}

.chapters__note {
  margin-top: var(--mbl-space-md);
  color: var(--mbl-text-muted);
  font-size: 0.875rem;
}
</style>

<i18n lang="json">
{
  "en": {
    "today": "Today",
    "this_week": "This week",
    "daily_average": "Daily average (last {count} days)",
    "weekly_average": "Weekly average (last {count} weeks)",
    "view": "Show",
    "view_daily": "Per day (last {count} days)",
    "view_weekly": "Per week (last {count} weeks)",
    "chart_label_daily": "Whole chapters read per day",
    "chart_label_weekly": "Whole chapters read per week",
    "chapters": "{count} chapter | {count} chapters",
    "week_of": "Week of {date}",
    "note": "Only chapters read in full on a single day are counted. Weeks start on Sunday."
  },
  "de": {
    "today": "Heute",
    "this_week": "Diese Woche",
    "daily_average": "Tagesdurchschnitt (letzte {count} Tage)",
    "weekly_average": "Wochendurchschnitt (letzte {count} Wochen)",
    "view": "Anzeige",
    "view_daily": "Pro Tag (letzte {count} Tage)",
    "view_weekly": "Pro Woche (letzte {count} Wochen)",
    "chart_label_daily": "Vollständig gelesene Kapitel pro Tag",
    "chart_label_weekly": "Vollständig gelesene Kapitel pro Woche",
    "chapters": "{count} Kapitel | {count} Kapitel",
    "week_of": "Woche vom {date}",
    "note": "Es werden nur Kapitel gezählt, die an einem einzigen Tag vollständig gelesen wurden. Wochen beginnen am Sonntag."
  },
  "es": {
    "today": "Hoy",
    "this_week": "Esta semana",
    "daily_average": "Promedio diario (últimos {count} días)",
    "weekly_average": "Promedio semanal (últimas {count} semanas)",
    "view": "Mostrar",
    "view_daily": "Por día (últimos {count} días)",
    "view_weekly": "Por semana (últimas {count} semanas)",
    "chart_label_daily": "Capítulos completos leídos por día",
    "chart_label_weekly": "Capítulos completos leídos por semana",
    "chapters": "{count} capítulo | {count} capítulos",
    "week_of": "Semana del {date}",
    "note": "Solo se cuentan los capítulos leídos completos en un mismo día. Las semanas empiezan el domingo."
  },
  "fr": {
    "today": "Aujourd’hui",
    "this_week": "Cette semaine",
    "daily_average": "Moyenne quotidienne ({count} derniers jours)",
    "weekly_average": "Moyenne hebdomadaire ({count} dernières semaines)",
    "view": "Afficher",
    "view_daily": "Par jour ({count} derniers jours)",
    "view_weekly": "Par semaine ({count} dernières semaines)",
    "chart_label_daily": "Chapitres lus en entier par jour",
    "chart_label_weekly": "Chapitres lus en entier par semaine",
    "chapters": "{count} chapitre | {count} chapitres",
    "week_of": "Semaine du {date}",
    "note": "Seuls les chapitres lus en entier le même jour sont comptés. Les semaines commencent le dimanche."
  },
  "ko": {
    "today": "오늘",
    "this_week": "이번 주",
    "daily_average": "일 평균 (최근 {count}일)",
    "weekly_average": "주 평균 (최근 {count}주)",
    "view": "보기",
    "view_daily": "일별 (최근 {count}일)",
    "view_weekly": "주별 (최근 {count}주)",
    "chart_label_daily": "하루에 끝까지 읽은 장 수",
    "chart_label_weekly": "한 주에 끝까지 읽은 장 수",
    "chapters": "{count}장",
    "week_of": "{date} 주",
    "note": "하루 안에 끝까지 읽은 장만 집계됩니다. 한 주는 일요일에 시작합니다."
  },
  "pt": {
    "today": "Hoje",
    "this_week": "Esta semana",
    "daily_average": "Média diária (últimos {count} dias)",
    "weekly_average": "Média semanal (últimas {count} semanas)",
    "view": "Mostrar",
    "view_daily": "Por dia (últimos {count} dias)",
    "view_weekly": "Por semana (últimas {count} semanas)",
    "chart_label_daily": "Capítulos completos lidos por dia",
    "chart_label_weekly": "Capítulos completos lidos por semana",
    "chapters": "{count} capítulo | {count} capítulos",
    "week_of": "Semana de {date}",
    "note": "Só são contados os capítulos lidos por completo num mesmo dia. As semanas começam no domingo."
  },
  "uk": {
    "today": "Сьогодні",
    "this_week": "Цей тиждень",
    "daily_average": "Середнє за день (останні {count} днів)",
    "weekly_average": "Середнє за тиждень (останні {count} тижнів)",
    "view": "Показати",
    "view_daily": "За днями (останні {count} днів)",
    "view_weekly": "За тижнями (останні {count} тижнів)",
    "chart_label_daily": "Повністю прочитані розділи за день",
    "chart_label_weekly": "Повністю прочитані розділи за тиждень",
    "chapters": "{count} розділ | {count} розділи | {count} розділів",
    "week_of": "Тиждень від {date}",
    "note": "Враховуються лише розділи, прочитані повністю за один день. Тиждень починається в неділю."
  }
}
</i18n>
