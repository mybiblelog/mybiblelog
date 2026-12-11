<template>
  <div class="recency mbl-box">
    <div class="recency__controls">
      <div class="recency__control">
        <label class="mbl-label" for="recency-timeframe">{{ ti('book_controls.timeframe') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="recency-timeframe" v-model="timeframe">
            <option v-for="opt in timeframeOptions" :key="opt" :value="opt">
              {{ tc('insights.last_n_days', { count: opt }) }}
            </option>
            <option value="all">
              {{ ti('book_controls.all_time') }}
            </option>
          </select>
        </div>
      </div>

      <div class="recency__control">
        <label class="mbl-label" for="recency-scope">{{ tc('insights.books') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="recency-scope" v-model="bookScope">
            <option value="all">
              {{ t('whole_bible') }}
            </option>
            <option value="old">
              {{ tb('old_testament') }}
            </option>
            <option value="new">
              {{ tb('new_testament') }}
            </option>
          </select>
        </div>
      </div>

      <div class="recency__control">
        <label class="mbl-label" for="recency-sort">{{ ti('book_controls.sort_by') }}</label>
        <div class="mbl-select mbl-select--sm">
          <select id="recency-sort" v-model="sortDir">
            <option value="bible">
              {{ ti('book_controls.bible_order') }}
            </option>
            <option value="alpha">
              {{ tc('sort.alphabetical') }}
            </option>
            <option value="recent">
              {{ t('most_recent') }}
            </option>
            <option value="oldest">
              {{ t('least_recent') }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <div class="recency__legend">
      <span class="recency__legend-label">{{ t('less_recent') }}</span>
      <span
        v-for="level in [1, 2, 3, 4]"
        :key="level"
        class="recency__swatch"
        :class="`recency__swatch--level-${level}`"
      />
      <span class="recency__legend-label">{{ t('more_recent') }}</span>
      <span class="recency__swatch recency__swatch--level-0 recency__legend-gap" />
      <span class="recency__legend-label">{{ t('not_read') }}</span>
    </div>

    <ul class="recency__list">
      <li v-for="row in rows" :key="row.bookIndex" class="recency__row">
        <span
          class="recency__swatch"
          :class="`recency__swatch--level-${row.level}`"
          :title="row.level > 0 ? row.absolute : t('not_read_in_timeframe')"
        />
        <span class="recency__name">{{ row.bookName }}</span>
        <span v-if="row.level > 0" class="recency__date">{{ row.relative }}</span>
        <span v-else class="recency__date recency__date--never">{{ t('not_read_in_timeframe') }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import { Bible, computeBookRecency, type InsightsLogEntry } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

dayjs.extend(relativeTime);
dayjs.extend(localizedFormat);

const props = defineProps({
  entries: {
    type: Array,
    default: () => [],
  },
});

const { locale, t } = useTranslation('insights', { keyPrefix: 'bookRecencyList' });
const { t: tb } = useTranslation('bible');
const { t: tc } = useTranslation('common');
const { t: ti } = useTranslation('insights');
const userSettingsStore = useUserSettingsStore();

const timeframeOptions = [30, 60, 90, 180, 365];
const timeframe = ref<number | 'all'>(365);
const bookScope = ref<'all' | 'old' | 'new'>('all');
const sortDir = ref<'bible' | 'alpha' | 'recent' | 'oldest'>('recent');

const newTestamentBooks = new Set(
  Bible.getAllBooks().filter(book => book.newTestament).map(book => book.bibleOrder),
);

const stripLeadingNumbers = (str: string) => str.replace(/^\d+\s*/, '').trim();

const rows = computed(() => {
  const entries = props.entries as InsightsLogEntry[];
  const endDate = dayjs().format('YYYY-MM-DD');
  const startDate = timeframe.value === 'all'
    ? entries.reduce((min, e) => (e.date < min ? e.date : min), endDate)
    : dayjs().subtract((timeframe.value as number) - 1, 'day').format('YYYY-MM-DD');

  const data = computeBookRecency(entries, startDate, endDate, {
    includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
  })
    .filter((book) => {
      if (bookScope.value === 'old') { return !newTestamentBooks.has(book.bookIndex); }
      if (bookScope.value === 'new') { return newTestamentBooks.has(book.bookIndex); }
      return true;
    })
    .map((book, order) => ({
      bookIndex: book.bookIndex,
      order,
      bookName: Bible.getBookName(book.bookIndex, locale.value),
      level: book.level,
      lastReadDate: book.lastReadDate,
      relative: book.lastReadDate ? dayjs(book.lastReadDate).locale(locale.value).fromNow() : '',
      absolute: book.lastReadDate ? dayjs(book.lastReadDate).locale(locale.value).format('LL') : '',
    }));

  return data.sort((a, b) => {
    if (sortDir.value === 'bible') { return a.order - b.order; }
    if (sortDir.value === 'alpha') { return stripLeadingNumbers(a.bookName).localeCompare(stripLeadingNumbers(b.bookName), locale.value); }
    // Books not read in the timeframe always sort last.
    if (!a.lastReadDate && !b.lastReadDate) { return a.order - b.order; }
    if (!a.lastReadDate) { return 1; }
    if (!b.lastReadDate) { return -1; }
    return sortDir.value === 'recent'
      ? b.lastReadDate.localeCompare(a.lastReadDate)
      : a.lastReadDate.localeCompare(b.lastReadDate);
  });
});
</script>

<style scoped>
.recency__controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-md);
}

.recency__control {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-2xs);
}

.recency__legend {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-sm);
  font-size: 0.75rem;
  color: var(--mbl-text-muted);
}

.recency__legend-label {
  white-space: nowrap;
}

.recency__legend-gap {
  margin-left: var(--mbl-space-xs);
}

.recency__list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.recency__row {
  display: grid;
  grid-template-columns: 0.85rem 1fr auto;
  align-items: center;
  gap: var(--mbl-space-xs);
  padding: var(--mbl-space-3xs) 0;
  font-size: 0.8rem;
  line-height: 1.4;
  border-bottom: 1px solid var(--mbl-border-soft);
}

.recency__swatch {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: var(--mbl-radius-sm);
  border: 1px solid var(--mbl-recency-swatch-border);
  background: var(--mbl-recency-0);
  flex: none;
}

.recency__swatch--level-0 { background: var(--mbl-recency-0); }
.recency__swatch--level-1 { background: var(--mbl-recency-1); }
.recency__swatch--level-2 { background: var(--mbl-recency-2); }
.recency__swatch--level-3 { background: var(--mbl-recency-3); }
.recency__swatch--level-4 { background: var(--mbl-recency-4); }

.recency__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--mbl-text-body);
}

.recency__date {
  text-align: right;
  color: var(--mbl-text-muted);
  white-space: nowrap;
}

.recency__date--never {
  color: var(--mbl-text-subtle);
  font-style: italic;
}
</style>
