<template>
  <div class="content-column">
    <busy-bar :busy="loadingReadingSuggestions && !readingSuggestions.length" />
    <header class="page-header">
      <h1 class="mbl-title">
        {{ tc('nav.today') }}
      </h1>
      <button class="mbl-button mbl-button--primary" :disabled="!hydrated" @click="openAddEntryForm">
        {{ tc('log_actions.add_entry') }}
      </button>
    </header>
    <br>
    <div class="today-page__progress-bar-container" data-screenshot="daily-goal">
      <double-progress-bar :primary-percentage="dailyGoalPercentCompleteNew" :secondary-percentage="dailyGoalPercentComplete" />
      <div class="mbl-level mbl-level--mobile">
        <div class="mbl-level-left">
          <div class="mbl-level-item">
            <span
              v-if="userSettings.dailyVerseCountGoal"
              data-testid="daily-goal-summary"
              :data-verses-read="newVersesReadToday"
              :data-goal="userSettings.dailyVerseCountGoal"
            >
              {{ t('new_verses_read', { read: newVersesReadToday, goal: userSettings.dailyVerseCountGoal }) }}
            </span>
            <span v-else>{{ tc('status.loading') }}</span>
          </div>
        </div>
        <div class="mbl-level-right">
          <div class="mbl-level-item">
            <span>{{ $n(dailyGoalPercentCompleteNew / 100, 'percent') }}</span>
          </div>
        </div>
      </div>
    </div>
    <reading-tracker-reset-card />
    <div class="entry-container" role="list" data-testid="log-entries">
      <ClientOnly>
        <log-entry
          v-for="entry of logEntriesForToday"
          :key="entry.id"
          role="listitem"
          :passage="entry"
          :actions="actionsForTodayLogEntry(entry)"
        />
        <skeleton-loader
          v-if="loadingLogEntries && !logEntriesForToday.length"
          key="loading"
        />
        <log-entry
          v-if="!loadingLogEntries && !logEntriesForToday.length"
          key="no-entries"
          role="listitem"
          :message="t('no_entries_today')"
        />
        <template #fallback>
          <skeleton-loader />
        </template>
      </ClientOnly>
    </div>
    <br>
    <div data-testid="reading-suggestions-section">
      <h3 class="mbl-title mbl-title--5">
        {{ t('reading_suggestions') }}
      </h3>
      <div class="entry-container" role="list" data-testid="reading-suggestions">
        <ClientOnly>
          <log-entry
            v-for="(passage, index) of readingSuggestionsWithNewVerseCounts"
            :key="`${index}-${passage.startVerseId}-${passage.endVerseId}`"
            role="listitem"
            :message="passage.suggestionContext"
            :passage="passage"
            :actions="actionsForReadingSuggestionPassage(passage)"
            :primary-action="{ label: t('log_short'), ariaLabel: tc('log_actions.log_reading'), callback: () => trackPassage(passage) }"
          />
          <skeleton-loader
            v-if="loadingReadingSuggestions && !readingSuggestions.length"
            key="loading"
            :count="3"
          />
          <log-entry
            v-if="!loadingReadingSuggestions && !readingSuggestions.length"
            key="no-suggestions"
            role="listitem"
            :message="t('no_suggestions')"
          />
          <template #fallback>
            <skeleton-loader :count="3" />
          </template>
        </ClientOnly>
      </div>
      <div class="mbl-text-center" style="margin-top: 1rem;">
        <NuxtLink class="mbl-button" :to="localePath('calendar')">
          {{ t('view_all_reading') }}
          <caret-right-icon style="margin-left: 0.2rem;" />
        </NuxtLink>
      </div>
    </div>
    <br>
    <div class="mbl-level mbl-level--mobile">
      <div class="mbl-level-left">
        <div class="mbl-level-item">
          <h3 class="mbl-title mbl-title--5">
            {{ t('recent_notes') }}
          </h3>
        </div>
      </div>
      <div class="mbl-level-right">
        <div class="mbl-level-item">
          <button class="mbl-button mbl-button--primary" @click="openNewNoteEditor">
            {{ tn('new_note') }}
          </button>
        </div>
      </div>
    </div>
    <div class="today-page__recent-notes-container" role="list" data-testid="recent-notes">
      <ClientOnly>
        <skeleton-loader
          v-if="passageNotesStore.loading && !recentNotes.length"
          variant="note"
          :count="3"
        />
        <template v-else-if="!recentNotes.length">
          <log-entry :message="t('no_recent_notes')" role="listitem" />
        </template>
        <template v-else>
          <passage-note
            v-for="note in recentNotes"
            :key="note.id"
            :note="note"
            :actions="actionsForRecentNote(note)"
            :get-reading-url="userSettingsStore.getReadingUrl"
            role="listitem"
            data-testid="recent-note"
          />
          <div class="mbl-text-center" style="margin-top: 1rem;">
            <NuxtLink class="mbl-button" :to="localePath('notes')">
              {{ t('view_all_notes') }}
              <caret-right-icon style="margin-left: 0.2rem;" />
            </NuxtLink>
          </div>
        </template>
        <template #fallback>
          <skeleton-loader variant="note" :count="3" />
        </template>
      </ClientOnly>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import BusyBar from '~/components/ui/BusyBar.vue';
import DoubleProgressBar from '~/components/ui/DoubleProgressBar.vue';
import ReadingTrackerResetCard from '~/components/ui/ReadingTrackerResetCard.vue';
import SkeletonLoader from '~/components/ui/SkeletonLoader.vue';
import LogEntry from '~/components/log/LogEntry.vue';
import PassageNote from '~/components/notes/PassageNote.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import { useAppInitStore } from '~/stores/app-init';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useReadingSuggestionsStore } from '~/stores/reading-suggestions';
import type { ReadingSuggestionPassage } from '@mybiblelog/shared';
import { usePassageNotesStore, type PassageNote as PassageNoteRecord } from '~/stores/passage-notes';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';

const { t } = useTranslation('today', { keyPrefix: 'todayPage' });
const { t: tc } = useTranslation('common');
const { t: tn } = useTranslation('notes');
const localePath = useLocalePath();

definePageMeta({ middleware: ['auth'] });
useHead({ title: () => tc('nav.today') });

const appInitStore = useAppInitStore();
const dateVerseCountsStore = useDateVerseCountsStore();
const logEntryEditorStore = useLogEntryEditorStore();
const readingSuggestionsStore = useReadingSuggestionsStore();
const passageNotesStore = usePassageNotesStore();
const passageNoteEditorStore = usePassageNoteEditorStore();
const userSettingsStore = useUserSettingsStore();
const dialogStore = useDialogStore();
const toastStore = useToastStore();
const { openPassageInBible } = useOpenInBible();

const hydrated = useHydrated();
const loadingLogEntries = ref(true);
const loadingReadingSuggestions = ref(true);

const userSettings = computed(() => userSettingsStore.settings);
const readingSuggestions = computed(() => readingSuggestionsStore.passages);
const recentNotes = computed(() => passageNotesStore.passageNotes.slice(0, 3));

const {
  logEntriesForToday,
  readingSuggestionsWithNewVerseCounts,
  newVersesReadToday,
  dailyGoalPercentComplete,
  dailyGoalPercentCompleteNew,
} = useDailyReadingProgress();

const { actionsForLogEntry: actionsForTodayLogEntry } = useLogEntryActions({ continueReading: true });

const actionsForReadingSuggestionPassage = (passage: ReadingSuggestionPassage) => [
  { label: tc('log_actions.open_bible'), callback: () => openPassageInBible(passage) },
];

const openAddEntryForm = () => {
  logEntryEditorStore.openEditor({ empty: true });
};

const trackPassage = (passage: ReadingSuggestionPassage) => {
  logEntryEditorStore.openEditor({
    id: null,
    date: dayjs().format('YYYY-MM-DD'),
    startVerseId: passage.startVerseId,
    endVerseId: passage.endVerseId,
  });
};

const openNewNoteEditor = () => {
  passageNoteEditorStore.openEditor();
};

const actionsForRecentNote = (note: PassageNoteRecord) => [
  { label: tc('actions.edit'), callback: () => passageNoteEditorStore.openEditor(note as Parameters<typeof passageNoteEditorStore.openEditor>[0]) },
  { label: tc('actions.delete'), callback: () => deletePassageNote(note.id) },
];

const deletePassageNote = async (id: string) => {
  const confirmed = await dialogStore.confirm({
    message: tn('delete_note.confirm'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  const success = await passageNotesStore.deletePassageNote(id);
  if (!success) {
    toastStore.add({ type: 'error', text: tn('delete_note.failed') });
  }
};
onMounted(async () => {
  try {
    await appInitStore.loadUserData();
  }
  finally {
    loadingLogEntries.value = false;
  }
  setTimeout(() => {
    dateVerseCountsStore.cacheDateVerseCounts();
  }, 0);
  try {
    await readingSuggestionsStore.refreshReadingSuggestions();
  }
  finally {
    loadingReadingSuggestions.value = false;
  }
  await passageNotesStore.resetQuery({
    limit: 3,
    offset: 0,
    sortOn: 'createdAt',
    sortDirection: 'descending',
  });
});
</script>

<style scoped>
.today-page__progress-bar-container {
  margin-top: calc(-1 * var(--mbl-space-md));
  margin-bottom: var(--mbl-space-xl);
}

.today-page__recent-notes-container {
  margin-top: var(--mbl-space-md);
}
</style>
