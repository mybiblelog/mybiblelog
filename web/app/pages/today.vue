<template>
  <div class="content-column">
    <busy-bar :busy="loadingReadingSuggestions && !readingSuggestions.length" />
    <header class="page-header">
      <h1 class="mbl-title">
        {{ t('today') }}
      </h1>
      <button class="mbl-button mbl-button--primary" :disabled="!hydrated" @click="openAddEntryForm">
        {{ t('add_entry') }}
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
              {{ t('new_verses_read', [newVersesReadToday, userSettings.dailyVerseCountGoal]) }}
            </span>
            <span v-else>{{ t('loading') }}</span>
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
    <div v-if="todayGoals.length" class="today-page__goals-section" data-testid="reading-goals-section">
      <div class="today-page__goals-header">
        <h3 class="mbl-title mbl-title--5">
          {{ t('goals') }}
        </h3>
        <NuxtLink :to="localePath('goals')" data-testid="reading-goals-all">
          {{ t('all_goals') }}
        </NuxtLink>
      </div>
      <div class="today-page__goals" role="list" data-testid="reading-goals">
        <reading-goal-card
          v-for="{ goal, progress } of todayGoals"
          :key="goal.id"
          role="listitem"
          :goal="goal"
          :progress="progress"
        />
      </div>
    </div>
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
            :primary-action="{ label: t('log_short'), ariaLabel: t('log_reading'), callback: () => trackPassage(passage) }"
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
            {{ t('new_note') }}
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
import ReadingGoalCard from '~/components/goals/ReadingGoalCard.vue';
import PassageNote from '~/components/notes/PassageNote.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import { useAppInitStore } from '~/stores/app-init';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useReadingSuggestionsStore } from '~/stores/reading-suggestions';
import type { ReadingSuggestionPassage } from '~/stores/reading-suggestions';
import { usePassageNotesStore, type PassageNote as PassageNoteRecord } from '~/stores/passage-notes';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useReadingGoalsStore } from '~/stores/reading-goals';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';

const { t } = useI18n();
const localePath = useLocalePath();

definePageMeta({ middleware: ['auth'] });
useHead({ title: () => t('today') });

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
const readingGoalsStore = useReadingGoalsStore();
const todayGoals = computed(() => readingGoalsStore.todayGoals);
const readingSuggestions = computed(() => readingSuggestionsStore.passages);
const recentNotes = computed(() => passageNotesStore.passageNotes.slice(0, 3));

const {
  logEntriesForToday,
  readingSuggestionsWithNewVerseCounts,
  newVersesReadToday,
  dailyGoalPercentComplete,
  dailyGoalPercentCompleteNew,
} = useDailyReadingProgress();

const { actionsForLogEntry: actionsForTodayLogEntry } = useLogEntryActions(t, {
  continueReading: true,
  deleteMessageKeys: {
    confirm: 'are_you_sure_you_want_to_delete_this_entry',
    failed: 'the_log_entry_could_not_be_deleted',
  },
});

const actionsForReadingSuggestionPassage = (passage: ReadingSuggestionPassage) => [
  { label: t('open_bible'), callback: () => openPassageInBible(passage) },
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
  { label: t('edit'), callback: () => passageNoteEditorStore.openEditor(note as Parameters<typeof passageNoteEditorStore.openEditor>[0]) },
  { label: t('delete'), callback: () => deletePassageNote(note.id) },
];

const deletePassageNote = async (id: string) => {
  const confirmed = await dialogStore.confirm({
    message: t('are_you_sure_you_want_to_delete_this_note'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  const success = await passageNotesStore.deletePassageNote(id);
  if (!success) {
    toastStore.add({ type: 'error', text: t('the_note_could_not_be_deleted') });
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
.today-page__goals {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.today-page__goals-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--mbl-space-md);
}

.today-page__goals-header a {
  font-size: 0.9rem;
}

.today-page__goals-section {
  margin-bottom: var(--mbl-space-xl);
}

.today-page__progress-bar-container {
  margin-top: calc(-1 * var(--mbl-space-md));
  margin-bottom: var(--mbl-space-xl);
}

.today-page__recent-notes-container {
  margin-top: var(--mbl-space-md);
}
</style>

<i18n lang="json">
{
  "en": {
    "today": "Today",
    "add_entry": "Add Entry",
    "new_verses_read": "{0} / {1} new verses",
    "loading": "Loading...",
    "edit": "Edit",
    "delete": "Delete",
    "take_note": "Take Note",
    "view_notes": "View Notes",
    "no_entries_today": "Nothing logged yet today. After you read, tap Add Entry or log one of the suggestions below.",
    "view_all_reading": "View All Reading",
    "goals": "Goals",
    "all_goals": "All goals",
    "reading_suggestions": "Reading Suggestions",
    "open_bible": "Open Bible",
    "continue_reading": "Continue Reading",
    "log_reading": "Log Reading",
    "log_short": "Log",
    "no_suggestions": "No Suggestions",
    "are_you_sure_you_want_to_delete_this_entry": "Are you sure you want to delete this entry?",
    "the_log_entry_could_not_be_deleted": "The log entry could not be deleted.",
    "are_you_sure_you_want_to_delete_this_note": "Are you sure you want to delete this note?",
    "the_note_could_not_be_deleted": "The note could not be deleted.",
    "recent_notes": "Recent Notes",
    "no_recent_notes": "No Notes",
    "new_note": "New Note",
    "view_all_notes": "View All Notes"
  },
  "de": {
    "today": "Heute",
    "add_entry": "Eintrag hinzufügen",
    "new_verses_read": "{0} / {1} neue Versetze",
    "loading": "Lädt...",
    "edit": "Bearbeiten",
    "delete": "Löschen",
    "take_note": "Notiz hinzufügen",
    "view_notes": "Notizen ansehen",
    "no_entries_today": "Heute noch nichts eingetragen. Tippen Sie nach dem Lesen auf „Eintrag hinzufügen“ oder tragen Sie einen der Vorschläge unten ein.",
    "view_all_reading": "Alle Lesungen ansehen",
    "goals": "Ziele",
    "all_goals": "Alle Ziele",
    "reading_suggestions": "Lesevorschläge",
    "open_bible": "Bibel öffnen",
    "continue_reading": "Weiterlesen",
    "log_reading": "Lesung hinzufügen",
    "log_short": "Eintragen",
    "no_suggestions": "Keine Vorschläge",
    "are_you_sure_you_want_to_delete_this_entry": "Sind Sie sicher, dass Sie diesen Eintrag löschen möchten?",
    "the_log_entry_could_not_be_deleted": "Der Eintrag konnte nicht gelöscht werden.",
    "are_you_sure_you_want_to_delete_this_note": "Sind Sie sicher, dass Sie diese Notiz löschen möchten?",
    "the_note_could_not_be_deleted": "Die Notiz konnte nicht gelöscht werden.",
    "recent_notes": "Letzte Notizen",
    "no_recent_notes": "Keine Notizen",
    "new_note": "Neue Notiz",
    "view_all_notes": "Alle Notizen ansehen"
  },
  "es": {
    "today": "Hoy",
    "add_entry": "Añadir entrada",
    "new_verses_read": "{0} / {1} versículos nuevos",
    "loading": "Cargando...",
    "edit": "Editar",
    "delete": "Borrar",
    "take_note": "Tomar nota",
    "view_notes": "Ver notas",
    "no_entries_today": "Todavía no has registrado nada hoy. Después de leer, toca «Añadir entrada» o registra una de las sugerencias de abajo.",
    "view_all_reading": "Ver toda la lectura",
    "goals": "Metas",
    "all_goals": "Todas las metas",
    "reading_suggestions": "Sugerencias de Lectura",
    "open_bible": "Abrir en la Biblia",
    "continue_reading": "Seguir leyendo",
    "log_reading": "Agregar lectura",
    "log_short": "Registrar",
    "no_suggestions": "No hay sugerencias",
    "are_you_sure_you_want_to_delete_this_entry": "¿Estás seguro de que quieres borrar esta entrada?",
    "the_log_entry_could_not_be_deleted": "No se pudo borrar la entrada del registro.",
    "are_you_sure_you_want_to_delete_this_note": "¿Estás seguro de que quieres borrar esta nota?",
    "the_note_could_not_be_deleted": "No se pudo borrar la nota.",
    "recent_notes": "Notas Recientes",
    "no_recent_notes": "Sin Notas",
    "new_note": "Nueva Nota",
    "view_all_notes": "Ver Todas las Notas"
  },
  "fr": {
    "today": "Aujourd'hui",
    "add_entry": "Ajouter une entrée",
    "new_verses_read": "{0} / {1} nouveaux versets",
    "loading": "Chargement...",
    "edit": "Éditer",
    "delete": "Supprimer",
    "take_note": "Prendre note",
    "view_notes": "Voir les notes",
    "no_entries_today": "Rien d'enregistré aujourd'hui. Après votre lecture, touchez « Ajouter une entrée » ou enregistrez l'une des suggestions ci-dessous.",
    "view_all_reading": "Voir toute la lecture",
    "goals": "Objectifs",
    "all_goals": "Tous les objectifs",
    "reading_suggestions": "Suggestions de Lecture",
    "open_bible": "Ouvrir dans la Bible",
    "continue_reading": "Continuer la lecture",
    "log_reading": "Ajouter une lecture",
    "log_short": "Noter",
    "no_suggestions": "Aucune suggestion",
    "are_you_sure_you_want_to_delete_this_entry": "Êtes-vous sûr de vouloir supprimer cette entrée?",
    "the_log_entry_could_not_be_deleted": "L'entrée du journal n'a pas pu être supprimée.",
    "are_you_sure_you_want_to_delete_this_note": "Êtes-vous sûr de vouloir supprimer cette note?",
    "the_note_could_not_be_deleted": "La note n'a pas pu être supprimée.",
    "recent_notes": "Notes Récentes",
    "no_recent_notes": "Aucune Note",
    "new_note": "Nouvelle Note",
    "view_all_notes": "Voir Toutes les Notes"
  },
  "ko": {
    "today": "오늘의 성경",
    "add_entry": "기록 추가",
    "new_verses_read": "새로 읽은 구절 {0} / {1}",
    "loading": "불러오는 중…",
    "edit": "편집",
    "delete": "삭제",
    "take_note": "노트 작성",
    "view_notes": "노트 보기",
    "no_entries_today": "오늘은 아직 기록이 없습니다. 읽은 후 '기록 추가'를 누르거나 아래 읽기 제안 중 하나를 기록하세요.",
    "view_all_reading": "모든 기록 보기",
    "goals": "목표",
    "all_goals": "모든 목표",
    "reading_suggestions": "읽기 제안",
    "open_bible": "성경 열기",
    "continue_reading": "이어서 읽기",
    "log_reading": "기록 추가",
    "log_short": "기록",
    "no_suggestions": "제안 없음",
    "are_you_sure_you_want_to_delete_this_entry": "해당 항목을 삭제할까요?",
    "the_log_entry_could_not_be_deleted": "읽기 기록을 삭제할 수 없습니다.",
    "are_you_sure_you_want_to_delete_this_note": "이 노트를 삭제할까요?",
    "the_note_could_not_be_deleted": "노트를 삭제할 수 없습니다.",
    "recent_notes": "최근 노트",
    "no_recent_notes": "노트 없음",
    "new_note": "노트 작성",
    "view_all_notes": "모든 노트 보기"
  },
  "pt": {
    "today": "Hoje",
    "add_entry": "Adicionar Entrada",
    "new_verses_read": "{0} / {1} novos versículos",
    "loading": "Carregando...",
    "edit": "Editar",
    "delete": "Excluir",
    "take_note": "Tomar nota",
    "view_notes": "Ver notas",
    "no_entries_today": "Nada registrado hoje ainda. Depois de ler, toque em “Adicionar Entrada” ou registre uma das sugestões abaixo.",
    "view_all_reading": "Ver toda a leitura",
    "goals": "Metas",
    "all_goals": "Todas as metas",
    "reading_suggestions": "Sugestões de Leitura",
    "open_bible": "Ler na Biblia",
    "continue_reading": "Continuar lendo",
    "log_reading": "Adicionar uma leitura",
    "log_short": "Registrar",
    "no_suggestions": "Sem sugestões",
    "are_you_sure_you_want_to_delete_this_entry": "Tem certeza de que deseja excluir esta entrada?",
    "the_log_entry_could_not_be_deleted": "A entrada do registro não pôde ser excluída.",
    "are_you_sure_you_want_to_delete_this_note": "Tem certeza de que deseja excluir esta nota?",
    "the_note_could_not_be_deleted": "A nota não pôde ser excluída.",
    "recent_notes": "Notas Recentes",
    "no_recent_notes": "Sem Notas",
    "new_note": "Nova Nota",
    "view_all_notes": "Ver Todas as Notas"
  },
  "uk": {
    "today": "Сьогодні",
    "add_entry": "Додати запис",
    "new_verses_read": "{0} / {1} нових віршів",
    "loading": "Завантаження...",
    "edit": "Редагувати",
    "delete": "Видалити",
    "take_note": "Записати",
    "view_notes": "Переглянути записи",
    "no_entries_today": "Сьогодні ще нічого не записано. Після читання натисніть «Додати запис» або запишіть одну з пропозицій нижче.",
    "view_all_reading": "Переглянути все читання",
    "goals": "Цілі",
    "all_goals": "Усі цілі",
    "reading_suggestions": "Рекомендації для Читання",
    "open_bible": "Читати в Біблії",
    "continue_reading": "Продовжити читання",
    "log_reading": "Додати читання",
    "log_short": "Записати",
    "no_suggestions": "Немає рекомендацій",
    "are_you_sure_you_want_to_delete_this_entry": "Ви впевнені, що хочете видалити цей запис?",
    "the_log_entry_could_not_be_deleted": "Не вдалося видалити запис.",
    "are_you_sure_you_want_to_delete_this_note": "Ви впевнені, що хочете видалити цю нотатку?",
    "the_note_could_not_be_deleted": "Не вдалося видалити нотатку.",
    "recent_notes": "Останні Нотатки",
    "no_recent_notes": "Немає Нотаток",
    "new_note": "Нова Нотатка",
    "view_all_notes": "Переглянути Всі Нотатки"
  }
}
</i18n>
