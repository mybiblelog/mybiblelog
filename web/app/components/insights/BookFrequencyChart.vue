<template>
  <div class="frequency mbl-box">
    <div class="frequency__controls">
      <div class="frequency__control">
        <label class="mbl-label" for="freq-timeframe">{{ t('timeframe') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="freq-timeframe" v-model.number="days">
            <option v-for="opt in timeframeOptions" :key="opt" :value="opt">
              {{ opt === ALL_TIME ? t('all_time') : t('last_n_days', { count: opt }) }}
            </option>
          </select>
        </div>
      </div>

      <div class="frequency__control">
        <label class="mbl-label" for="freq-metric">{{ t('metric') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="freq-metric" v-model="metric">
            <option value="raw">
              {{ t('raw_counts') }}
            </option>
            <option value="proportional">
              {{ t('proportional') }}
            </option>
          </select>
        </div>
      </div>

      <div class="frequency__control">
        <label class="mbl-label" for="freq-sort">{{ t('sort_by') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="freq-sort" v-model="sort">
            <option value="bible">
              {{ t('bible_order') }}
            </option>
            <option value="alpha">
              {{ t('alphabetical') }}
            </option>
            <option value="most">
              {{ t('most_read') }}
            </option>
            <option value="least">
              {{ t('least_read') }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="frequency__bars">
      <div v-for="row in rows" :key="row.bookIndex" class="frequency__row">
        <div class="frequency__name" :title="row.bookName">
          {{ row.bookName }}
        </div>
        <div class="frequency__track">
          <div class="frequency__fill" :style="{ width: row.width + '%' }" />
        </div>
        <div class="frequency__value">
          {{ row.label }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup vapor lang="ts">
import dayjs from 'dayjs';
import { Bible, computeBookFrequencies, type InsightsLogEntry } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = defineProps({
  entries: {
    type: Array,
    default: () => [],
  },
});

const { locale, t } = useI18n();
const userSettingsStore = useUserSettingsStore();

const ALL_TIME = 0;
const timeframeOptions = [30, 60, 90, 180, 365, ALL_TIME];
const days = ref(30);
const metric = ref<'raw' | 'proportional'>('raw');
const sort = ref<'bible' | 'alpha' | 'most' | 'least'>('bible');

const stripLeadingNumbers = (str: string) => str.replace(/^\d+\s*/, '').trim();

const rows = computed(() => {
  const entries = props.entries as InsightsLogEntry[];
  const range = days.value === ALL_TIME
    ? undefined
    : {
      startDate: dayjs().subtract(days.value - 1, 'day').format('YYYY-MM-DD'),
      endDate: dayjs().format('YYYY-MM-DD'),
    };
  const frequencies = computeBookFrequencies(entries, range, {
    includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
  });

  const useProportion = metric.value === 'proportional';
  const enriched = frequencies.map((freq, order) => ({
    bookIndex: freq.bookIndex,
    order,
    bookName: Bible.getBookName(freq.bookIndex, locale.value),
    value: useProportion ? freq.proportion : freq.verseCount,
    label: useProportion
      ? `${Math.round(freq.proportion * 100)}%`
      : String(freq.verseCount),
  }));

  const max = enriched.reduce((m, r) => Math.max(m, r.value), 0);

  const withWidth = enriched.map(r => ({
    ...r,
    width: max > 0 ? (r.value / max) * 100 : 0,
  }));

  switch (sort.value) {
  case 'alpha':
    return withWidth.sort((a, b) => stripLeadingNumbers(a.bookName).localeCompare(stripLeadingNumbers(b.bookName), locale.value));
  case 'most':
    return withWidth.sort((a, b) => b.value - a.value || a.order - b.order);
  case 'least':
    return withWidth.sort((a, b) => a.value - b.value || a.order - b.order);
  case 'bible':
  default:
    return withWidth.sort((a, b) => a.order - b.order);
  }
});
</script>

<style scoped>
.frequency__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-xl);
}

.frequency__control {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-2xs);
}

.frequency__bars {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-2xs);
}

.frequency__row {
  display: grid;
  grid-template-columns: 8rem 1fr 3rem;
  align-items: center;
  gap: var(--mbl-space-xs);
}

.frequency__name {
  font-size: 0.8rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--mbl-text-body);
}

.frequency__track {
  height: 0.9rem;
  background: var(--mbl-progress-track-bg);
  border-radius: var(--mbl-radius-sm);
  overflow: hidden;
}

.frequency__fill {
  height: 100%;
  background: var(--mbl-success);
  border-radius: var(--mbl-radius-sm);
  transition: width 0.3s ease;
}

.frequency__value {
  font-size: 0.75rem;
  text-align: right;
  color: var(--mbl-text-muted);
  font-variant-numeric: tabular-nums;
}
</style>

<i18n lang="json">
{
  "en": {
    "timeframe": "Timeframe",
    "metric": "Metric",
    "sort_by": "Sort by",
    "last_n_days": "Last {count} days",
    "all_time": "All time",
    "raw_counts": "Verse counts",
    "proportional": "Proportional",
    "bible_order": "Bible order",
    "alphabetical": "Alphabetical",
    "most_read": "Most read",
    "least_read": "Least read"
  },
  "de": {
    "timeframe": "Zeitraum",
    "metric": "Messwert",
    "sort_by": "Sortieren nach",
    "last_n_days": "Letzte {count} Tage",
    "all_time": "Gesamter Zeitraum",
    "raw_counts": "Verszahlen",
    "proportional": "Anteilig",
    "bible_order": "Bibelreihenfolge",
    "alphabetical": "Alphabetisch",
    "most_read": "Meist gelesen",
    "least_read": "Am wenigsten gelesen"
  },
  "es": {
    "timeframe": "Período",
    "metric": "Métrica",
    "sort_by": "Ordenar por",
    "last_n_days": "Últimos {count} días",
    "all_time": "Todo el tiempo",
    "raw_counts": "Recuento de versículos",
    "proportional": "Proporcional",
    "bible_order": "Orden bíblico",
    "alphabetical": "Alfabético",
    "most_read": "Más leídos",
    "least_read": "Menos leídos"
  },
  "fr": {
    "timeframe": "Période",
    "metric": "Mesure",
    "sort_by": "Trier par",
    "last_n_days": "{count} derniers jours",
    "all_time": "Depuis le début",
    "raw_counts": "Nombre de versets",
    "proportional": "Proportionnel",
    "bible_order": "Ordre biblique",
    "alphabetical": "Alphabétique",
    "most_read": "Plus lus",
    "least_read": "Moins lus"
  },
  "ko": {
    "timeframe": "기간",
    "metric": "지표",
    "sort_by": "정렬 기준",
    "last_n_days": "최근 {count}일",
    "all_time": "전체 기간",
    "raw_counts": "구절 수",
    "proportional": "비율",
    "bible_order": "성경 순서",
    "alphabetical": "알파벳순",
    "most_read": "많이 읽음",
    "least_read": "적게 읽음"
  },
  "pt": {
    "timeframe": "Período",
    "metric": "Métrica",
    "sort_by": "Ordenar por",
    "last_n_days": "Últimos {count} dias",
    "all_time": "Todo o período",
    "raw_counts": "Contagem de versículos",
    "proportional": "Proporcional",
    "bible_order": "Ordem bíblica",
    "alphabetical": "Alfabético",
    "most_read": "Mais lidos",
    "least_read": "Menos lidos"
  },
  "uk": {
    "timeframe": "Період",
    "metric": "Показник",
    "sort_by": "Сортувати за",
    "last_n_days": "Останні {count} днів",
    "all_time": "За весь час",
    "raw_counts": "Кількість віршів",
    "proportional": "Пропорційно",
    "bible_order": "Біблійний порядок",
    "alphabetical": "За алфавітом",
    "most_read": "Найбільше читали",
    "least_read": "Найменше читали"
  }
}
</i18n>
