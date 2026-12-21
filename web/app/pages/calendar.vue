<template>
  <div class="content-column">
    <ClientOnly>
      <busy-bar :busy="dateVerseCountsStore.busy" />
      <reading-tracker-reset-card />
      <div id="calendar-page">
        <calendar-month
          :get-date-verse-counts="dateVerseCountsStore.getDateVerseCounts"
          :daily-verse-count-goal="userSettings.dailyVerseCountGoal"
          :tracker-start-date="userSettings.lookBackDate"
          :earliest-date="earliestEntryDate"
          @day-selected="selectDate"
        />
        <div
          v-if="currentDate && currentDate === userSettings.lookBackDate"
          class="mbl-message mbl-message--info calendar-page__tracker-start-alert"
        >
          <div class="mbl-message__body">
            {{ t('tracker_start_date_message') }}
          </div>
        </div>
        <div v-if="currentDate" class="entry-container" data-testid="calendar-day-entries" :data-date="entryDate.date">
          <div class="entry-date">
            <div>
              <div class="date" data-testid="calendar-selected-date">
                {{ displayDateFormatted }}
              </div>
              <div class="verse-count" data-testid="calendar-selected-verse-count" :data-verse-count="entryDate.verses">
                {{ entryDate.verses }} {{ t('verse', { count: entryDate.verses }) }}
              </div>
            </div>
            <button
              class="mbl-button mbl-button--primary mbl-button--icon calendar-page__add-entry-button"
              :title="tc('log_actions.add_entry')"
              :aria-label="tc('log_actions.add_entry')"
              data-testid="calendar-add-entry"
              @click="openAddEntryFormForDate(entryDate.date)"
            >
              <plus-icon width="20px" height="20px" />
            </button>
          </div>
          <log-entry v-for="entry of entryDate.entries" :key="entry.id" :passage="entry" :actions="actionsForLogEntry(entry)" />
          <div v-if="!entryDate.entries.length" class="calendar-page__no-entries mbl-card mbl-card--list-item">
            {{ t('no_entries') }}
          </div>
        </div>
      </div>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible, displayDate } from '@mybiblelog/shared';
import BusyBar from '~/components/ui/BusyBar.vue';
import CalendarMonth from '~/components/calendar/CalendarMonth.vue';
import LogEntry from '~/components/log/LogEntry.vue';
import ReadingTrackerResetCard from '~/components/ui/ReadingTrackerResetCard.vue';
import PlusIcon from '~/components/svg/PlusIcon.vue';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useAppInitStore } from '~/stores/app-init';

definePageMeta({ middleware: ['auth'] });
const { t, locale } = useTranslation('calendar', { keyPrefix: 'calendarPage' });
const { t: tc } = useTranslation('common');
useHead({ title: () => tc('nav.calendar') });

const logEntriesStore = useLogEntriesStore();
const userSettingsStore = useUserSettingsStore();
const dateVerseCountsStore = useDateVerseCountsStore();

const userSettings = computed(() => userSettingsStore.settings);
const currentDate = ref<string | null>(null);

const earliestEntryDate = computed(() => {
  let earliest: string | undefined;
  for (const { date } of logEntriesStore.logEntries) {
    if (!earliest || date < earliest) { earliest = date; }
  }
  return earliest;
});

const entryDate = computed(() => {
  const dateLogEntries = [];
  let dateVerses = 0;
  for (const logEntry of logEntriesStore.logEntries) {
    if (logEntry.date === currentDate.value) {
      dateLogEntries.push(logEntry);
      dateVerses += Bible.countRangeVerses(logEntry.startVerseId, logEntry.endVerseId);
    }
  }
  return { date: currentDate.value, entries: dateLogEntries, verses: dateVerses };
});

const displayDateFormatted = computed(() => displayDate(currentDate.value ?? '', locale.value));

const { actionsForLogEntry } = useLogEntryActions({ continueReading: true });

function openAddEntryFormForDate(date: string | null) {
  useLogEntryEditorStore().openEditor({ empty: true, date: date ?? '' });
}

function selectDate(date: string | null) {
  currentDate.value = date;
}

onMounted(async () => {
  currentDate.value = dayjs().format('YYYY-MM-DD');
  await useAppInitStore().loadUserData();
  setTimeout(() => { dateVerseCountsStore.cacheDateVerseCounts(); }, 0);
});
</script>

<style scoped>
.entry-date {
  padding: var(--mbl-space-md) var(--mbl-space-xs) 0;
  display: flex;
  justify-content: space-between;
}
.entry-date .date { display: flex; flex-direction: column; font-weight: bold; }
.entry-date .verse-count { font-size: 0.8em; }
.calendar-page__add-entry-button { align-self: center; }
.calendar-page__no-entries { margin: var(--mbl-space-xs) 0; }
.calendar-page__tracker-start-alert { margin-top: var(--mbl-space-sm); }
</style>
