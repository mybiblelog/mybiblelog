<template>
  <div class="content-column">
    <header class="page-header">
      <h1 class="mbl-title">
        {{ t('progress') }}
      </h1>
      <NuxtLink class="mbl-button" :to="localePath('books')">
        {{ tc('nav.bible_books') }}
        <caret-right-icon style="margin-left: 0.2rem;" />
      </NuxtLink>
    </header>
    <busy-bar :busy="dateVerseCountsBusy" />
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_reading_settings.title') }}
        </h2>
        <p>{{ t('your_reading_settings.description') }}</p>
        <div class="mbl-button-group">
          <NuxtLink class="mbl-button" :to="localePath('settings-reading')">
            {{ t('your_reading_settings.update_settings') }}
          </NuxtLink>
        </div>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>{{ t('your_reading_settings.tracker_start_date') }}</td>
              <td>{{ displayDate(userSettings.lookBackDate) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_reading_settings.daily_verse_count_goal') }}</td>
              <td>{{ userSettings.dailyVerseCountGoal }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_progress_so_far.title') }}
        </h2>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>{{ t('your_progress_so_far.total_bible_verses') }}</td>
              <td>{{ grouped(totalBibleVerseCount) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_progress_so_far.verses_read') }}</td>
              <td>{{ grouped(uniqueVersesReadSinceLookBackDate) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_progress_so_far.verses_remaining') }}</td>
              <td>{{ grouped(unreadVerses) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_progress_so_far.percent_complete') }}</td>
              <td>{{ n(Math.floor(uniqueVersesReadSinceLookBackDate / totalBibleVerseCount * 100) / 100, 'percent') }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_outlook.historical.title') }}
        </h2>
        <i18n-trans :t="t" i18n-key="your_outlook.historical.description" tag="p">
          <template #startDate>
            <strong>{{ t('your_reading_settings.tracker_start_date') }}</strong>
          </template>
        </i18n-trans>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>
                <i18n-trans :t="t" i18n-key="your_outlook.days_since_start_date">
                  <template #startDate>
                    <strong>{{ t('your_reading_settings.start_date') }}</strong>
                  </template>
                </i18n-trans>
              </td>
              <td>{{ grouped(daysSinceLookBackDate) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.average_daily_verses_read') }}</td>
              <td>{{ grouped(averageUniqueVersesReadDailySinceLookBackDate) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.days_to_finish_at_this_rate') }}</td>
              <td>{{ grouped(daysToFinishBibleBasedOnLookBackDateAverage) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.date_to_finish_at_this_rate') }}</td>
              <td>{{ displayDate(dateToFinishBibleBasedOnLookBackDateAverage) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_outlook.30_day.title') }}
        </h2>
        <p>{{ t('your_outlook.30_day.description') }}</p>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>{{ t('your_outlook.average_daily_verses_read') }}</td>
              <td>{{ grouped(averageDailyVersesReadPastXDays(30)) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.days_to_finish_at_this_rate') }}</td>
              <td>{{ grouped(daysToFinishBibleBasedOnXDayAverage(30)) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.date_to_finish_at_this_rate') }}</td>
              <td>{{ displayDate(dateToFinishBibleBasedOnXDayAverage(30)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_outlook.7_day.title') }}
        </h2>
        <p>{{ t('your_outlook.7_day.description') }}</p>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>{{ t('your_outlook.average_daily_verses_read') }}</td>
              <td>{{ grouped(averageDailyVersesReadPastXDays(7)) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.days_to_finish_at_this_rate') }}</td>
              <td>{{ grouped(daysToFinishBibleBasedOnXDayAverage(7)) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.date_to_finish_at_this_rate') }}</td>
              <td>{{ displayDate(dateToFinishBibleBasedOnXDayAverage(7)) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('your_outlook.today.title') }}
        </h2>
        <p>{{ t('your_outlook.today.description') }}</p>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td>{{ t('your_outlook.verses_read') }}</td>
              <td>{{ grouped(newVersesReadToday) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.days_to_finish_at_this_rate') }}</td>
              <td>{{ grouped(daysToFinishBibleBasedOnToday) }}</td>
            </tr>
            <tr>
              <td>{{ t('your_outlook.date_to_finish_at_this_rate') }}</td>
              <td>{{ displayDate(dateToFinishBibleBasedOnToday) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
    <article class="mbl-box progress-section">
      <div class="mbl-content">
        <h2 class="mbl-title mbl-title--5">
          {{ t('set_a_goal.title') }}
        </h2>
        <p>{{ t('set_a_goal.description') }}</p>
        <table class="mbl-table">
          <tbody>
            <tr>
              <td colspan="2">
                <label>{{ t('set_a_goal.goal_finish_date') }}
                  <input v-model="goalFinishDate" class="mbl-input" type="date">
                </label>
              </td>
            </tr>
            <tr v-if="goalFinishDateError">
              <td colspan="2">
                <span class="mbl-text-danger">{{ goalFinishDateError }}</span>
              </td>
            </tr>
            <tr>
              <td>{{ t('set_a_goal.days_to_finish_by_goal') }}</td>
              <td>{{ daysToFinishByGoalFinishDate }}</td>
            </tr>
            <tr>
              <td>{{ t('set_a_goal.verses_required_each_day') }}</td>
              <td>{{ versesRequiredEachDayForGoal }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible } from '@mybiblelog/shared';
import BusyBar from '~/components/ui/BusyBar.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useAppInitStore } from '~/stores/app-init';

definePageMeta({ middleware: ['auth'] });
const { t, locale, i18n } = useTranslation('progress', { keyPrefix: 'progressPage' });
const { n } = i18n;
// Projections divide by the reading pace, which is 0 for a new user; vue-i18n
// renders "" for a non-finite number but warns, so skip the call.
const grouped = (value: number) => (Number.isFinite(value) ? n(value, 'grouped') : '');
const { t: tc } = useTranslation('common');
const localePath = useLocalePath();
useHead({ title: () => t('progress') });

const logEntriesStore = useLogEntriesStore();
const dateVerseCountsStore = useDateVerseCountsStore();
const userSettingsStore = useUserSettingsStore();

const goalFinishDate = ref('');
const goalFinishDateError = ref('');
const daysToFinishByGoalFinishDate = ref<string | number>('?');
const versesRequiredEachDayForGoal = ref<string | number>('?');

const dateVerseCountsBusy = computed(() => dateVerseCountsStore.busy);
const logEntries = computed(() => logEntriesStore.currentLogEntries);
const userSettings = computed(() => userSettingsStore.settings);

// Total verses for the reader's selected canon, so progress is measured against
// the same book set shown on the /books and /checklist pages.
const totalBibleVerseCount = computed(() =>
  Bible.getTotalVerseCount(userSettings.value.includeDeuterocanonical),
);

const newVersesReadToday = computed(() =>
  dateVerseCountsStore.getDateVerseCounts(dayjs().format('YYYY-MM-DD')).unique,
);

const daysSinceLookBackDate = computed(() => {
  const today = dayjs();
  const lookBackDate = dayjs(userSettings.value.lookBackDate);
  return today.diff(lookBackDate, 'day');
});

const uniqueVersesReadSinceLookBackDate = computed(() =>
  Bible.countUniqueRangeVerses(
    Bible.filterRangesToCanon(logEntries.value, userSettings.value.includeDeuterocanonical),
  ),
);

const averageUniqueVersesReadDailySinceLookBackDate = computed(() =>
  Math.floor(uniqueVersesReadSinceLookBackDate.value / daysSinceLookBackDate.value),
);

const unreadVerses = computed(() =>
  totalBibleVerseCount.value - uniqueVersesReadSinceLookBackDate.value,
);

const daysToFinishBibleBasedOnLookBackDateAverage = computed(() => {
  const daily = averageUniqueVersesReadDailySinceLookBackDate.value;
  if (!daily) { return Infinity; }
  return Math.ceil(unreadVerses.value / daily);
});

const dateToFinishBibleBasedOnLookBackDateAverage = computed(() => {
  const days = daysToFinishBibleBasedOnLookBackDateAverage.value;
  if (days === Infinity) { return 'Never'; }
  return dayjs().add(days, 'day').format('YYYY-MM-DD');
});

const daysToFinishBibleBasedOnToday = computed(() => {
  const daily = newVersesReadToday.value;
  if (!daily) { return Infinity; }
  return Math.ceil(unreadVerses.value / daily);
});

const dateToFinishBibleBasedOnToday = computed(() => {
  const days = daysToFinishBibleBasedOnToday.value;
  if (days === Infinity) { return 'Never'; }
  return dayjs().add(days, 'day').format('YYYY-MM-DD');
});

function averageDailyVersesReadPastXDays(x: number): number {
  const today = dayjs();
  let targetDate = today.subtract(x, 'day');
  const lookBackDate = dayjs(userSettings.value.lookBackDate);
  if (targetDate.isBefore(lookBackDate)) { targetDate = lookBackDate; }
  const daysAgo = Math.abs(targetDate.diff(today, 'day'));

  let cumulativeUniqueVerses = 0;
  let currentDate = targetDate;
  while (currentDate.isBefore(today)) {
    const { unique } = dateVerseCountsStore.getDateVerseCounts(currentDate.format('YYYY-MM-DD'));
    cumulativeUniqueVerses += unique;
    currentDate = currentDate.add(1, 'day');
  }
  return cumulativeUniqueVerses / daysAgo;
}

function daysToFinishBibleBasedOnXDayAverage(x: number): number {
  const daily = averageDailyVersesReadPastXDays(x);
  if (!daily) { return Infinity; }
  return Math.ceil(unreadVerses.value / daily);
}

function dateToFinishBibleBasedOnXDayAverage(x: number): string {
  const days = daysToFinishBibleBasedOnXDayAverage(x);
  if (days === Infinity) { return 'Never'; }
  return dayjs().add(days, 'day').format('YYYY-MM-DD');
}

function displayDate(dateString: string): string {
  if (dateString === 'Never') { return t('never'); }
  const date = dayjs(dateString).toDate();
  return date.toLocaleDateString(locale.value, { year: 'numeric', month: 'short', day: 'numeric' });
}

watch(goalFinishDate, (newVal) => {
  const today = dayjs().startOf('day');
  const goalDate = dayjs(newVal).startOf('day');
  const difference = goalDate.diff(today, 'day');
  if (difference <= 0) {
    goalFinishDateError.value = t('set_a_goal.goal_finish_date_error');
    daysToFinishByGoalFinishDate.value = '?';
    versesRequiredEachDayForGoal.value = '?';
    return;
  }
  daysToFinishByGoalFinishDate.value = n(difference, 'grouped');
  versesRequiredEachDayForGoal.value = n(Math.ceil(unreadVerses.value / difference), 'grouped');
  goalFinishDateError.value = '';
});

onMounted(async () => {
  await useAppInitStore().loadUserData();
  setTimeout(() => {
    dateVerseCountsStore.cacheDateVerseCounts();
  }, 0);
});
</script>

<style scoped>
.progress-section + .progress-section {
  margin-top: var(--mbl-space-xl);
}

td:nth-child(2) {
  white-space: pre;
}
</style>
