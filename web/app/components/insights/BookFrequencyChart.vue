<template>
  <div class="frequency mbl-box">
    <div class="frequency__controls">
      <div class="frequency__control">
        <label class="mbl-label" for="freq-timeframe">{{ ti('book_controls.timeframe') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="freq-timeframe" v-model.number="days">
            <option v-for="opt in timeframeOptions" :key="opt" :value="opt">
              {{ opt === ALL_TIME ? ti('book_controls.all_time') : tc('insights.last_n_days', { count: opt }) }}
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
        <label class="mbl-label" for="freq-sort">{{ ti('book_controls.sort_by') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="freq-sort" v-model="sort">
            <option value="bible">
              {{ ti('book_controls.bible_order') }}
            </option>
            <option value="alpha">
              {{ tc('sort.alphabetical') }}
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

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible, computeBookFrequencies, type InsightsLogEntry } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = defineProps({
  entries: {
    type: Array,
    default: () => [],
  },
});

const { locale, t } = useTranslation('insights', { keyPrefix: 'bookFrequencyChart' });
const { t: tc } = useTranslation('common');
const { t: ti } = useTranslation('insights');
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
