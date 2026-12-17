<template>
  <div class="reader-page content-column content-column--wide">
    <div class="reader-page__toolbar">
      <nuxt-link
        v-if="chapterIndex > 1"
        class="reader-page__nav mbl-button mbl-button--light"
        :to="chapterPath(chapterIndex - 1)"
        :aria-label="t('previous_chapter')"
        data-testid="reader-previous"
      >
        ‹
      </nuxt-link>
      <span v-else class="reader-page__nav-placeholder" />
      <h1 class="reader-page__title mbl-title">
        <nuxt-link :to="localePath({ name: 'books-book', params: { book: bookIndex } })" class="reader-page__book-link">{{ bookName }}</nuxt-link>
        {{ chapterIndex }}
      </h1>
      <nuxt-link
        v-if="chapterIndex < chapterCount"
        class="reader-page__nav mbl-button mbl-button--light"
        :to="chapterPath(chapterIndex + 1)"
        :aria-label="t('next_chapter')"
        data-testid="reader-next"
      >
        ›
      </nuxt-link>
      <span v-else class="reader-page__nav-placeholder" />
    </div>

    <div class="reader-page__layout">
      <article class="reader-page__text mbl-card" :aria-busy="status === 'loading' ? 'true' : 'false'">
        <reader-translation-notice
          v-if="translation"
          class="reader-page__notice"
          :translation="translation"
          :book-index="bookIndex"
          :chapter-index="chapterIndex"
        />

        <div v-if="status === 'loading'" class="reader-page__loading" data-testid="reader-loading">
          <div v-for="n in 8" :key="n" class="reader-page__loading-line" />
        </div>
        <div v-else-if="status === 'error'" class="reader-page__error" data-testid="reader-error">
          <p>{{ t('load_failed') }}</p>
          <button type="button" class="mbl-button mbl-button--light" @click="load()">
            {{ t('retry') }}
          </button>
        </div>
        <template v-else>
          <chapter-text
            :sections="sections"
            interactive
            :selection="selection"
            :noted-verses="notedVerses"
            :highlight="focusedSpan"
            @tap-verse="tapVerse"
          />
          <div class="reader-page__footer">
            <button
              type="button"
              class="mbl-button mbl-button--primary"
              :disabled="logging"
              data-testid="reader-mark-chapter-read"
              @click="markRead(chapterRange)"
            >
              {{ t('mark_read', { passage: chapterLabel }) }}
            </button>
            <nuxt-link v-if="chapterIndex < chapterCount" class="reader-page__next-link" :to="chapterPath(chapterIndex + 1)">
              {{ bookName }} {{ chapterIndex + 1 }} ›
            </nuxt-link>
          </div>
        </template>
      </article>

      <reader-notes-rail
        ref="rail"
        class="reader-page__rail"
        :chapter-notes="chapterNotes"
        :selection-label="selectionLabel"
        :focused-note-id="focusedNoteId"
        :saving="saving"
        @save="saveNote"
        @cancel="selection = null"
        @mark-read="markSelectionRead"
        @more-options="openFullEditor"
        @focus-note="focusedNoteId = $event"
        @edit-note="editNote"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import {
  Bible,
  extendVerseSelection,
  getChapterRange,
  verseSpanToRange,
  type PassageNote,
  type VerseRange,
  type VerseSpan,
} from '@mybiblelog/shared';
import ChapterText from '~/components/reader/ChapterText.vue';
import ReaderNotesRail from '~/components/reader/ReaderNotesRail.vue';
import ReaderTranslationNotice from '~/components/reader/ReaderTranslationNotice.vue';
import { useAppInitStore } from '~/stores/app-init';
import { useLogEntriesStore } from '~/stores/log-entries';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { usePassageNotesStore } from '~/stores/passage-notes';
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth', 'valid-book', 'valid-chapter'] });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const route = useRoute();

const bookIndex = computed(() => Number(route.params.book));
const chapterIndex = computed(() => Number(route.params.chapter));
const bookName = computed(() => Bible.getBookName(bookIndex.value, locale.value));
const chapterCount = computed(() => Bible.getBookChapterCount(bookIndex.value));
const chapterRange = computed(() => getChapterRange(bookIndex.value, chapterIndex.value));
const chapterLabel = computed(() => `${bookName.value} ${chapterIndex.value}`);

useHead({ title: () => chapterLabel.value });

const chapterPath = (chapter: number) => localePath({ name: 'read-book-chapter', params: { book: bookIndex.value, chapter } });

const { status, sections, translation, chapterNotes, notedVerses, load, reloadNotes } =
  useChapterReader(bookIndex, chapterIndex);

const selection = ref<VerseSpan | null>(null);
const focusedNoteId = ref<string | null>(null);
const saving = ref(false);
const logging = ref(false);
const rail = ref<InstanceType<typeof ReaderNotesRail> | null>(null);

watch([bookIndex, chapterIndex], () => {
  selection.value = null;
  focusedNoteId.value = null;
});

const selectionRange = computed(() =>
  selection.value ? verseSpanToRange(bookIndex.value, chapterIndex.value, selection.value) : null);

const selectionLabel = computed(() => selectionRange.value
  ? Bible.displayVerseRange(selectionRange.value.startVerseId, selectionRange.value.endVerseId, locale.value)
  : '');

const focusedSpan = computed(() =>
  chapterNotes.value.find(({ note }) => note.id === focusedNoteId.value)?.span ?? null);

function tapVerse(verse: number) {
  selection.value = extendVerseSelection(selection.value, verse);
  focusedNoteId.value = null;
}

const toastStore = useToastStore();
const logEntriesStore = useLogEntriesStore();
const passageNotesStore = usePassageNotesStore();
const passageNoteEditorStore = usePassageNoteEditorStore();

async function markRead(range: VerseRange) {
  logging.value = true;
  try {
    await logEntriesStore.createLogEntry({
      date: dayjs().format('YYYY-MM-DD'),
      startVerseId: range.startVerseId,
      endVerseId: range.endVerseId,
    });
    const passage = Bible.displayVerseRange(range.startVerseId, range.endVerseId, locale.value);
    toastStore.add({ type: 'success', text: t('logged', { passage }) });
    return true;
  }
  catch {
    toastStore.add({ type: 'error', text: t('log_failed') });
    return false;
  }
  finally {
    logging.value = false;
  }
}

async function markSelectionRead() {
  if (selectionRange.value && await markRead(selectionRange.value)) {
    selection.value = null;
  }
}

async function saveNote(content: string) {
  if (!selectionRange.value) { return; }
  saving.value = true;
  try {
    const created = await passageNotesStore.createPassageNote({
      content,
      passages: [selectionRange.value],
      tags: [],
    });
    rail.value?.clearDraft();
    selection.value = null;
    await reloadNotes();
    focusedNoteId.value = created.id;
    toastStore.add({ type: 'success', text: t('note_saved') });
  }
  catch {
    toastStore.add({ type: 'error', text: t('note_failed') });
  }
  finally {
    saving.value = false;
  }
}

function openFullEditor(draft: string) {
  if (!selectionRange.value) { return; }
  passageNoteEditorStore.openEditor({ passages: [selectionRange.value], content: draft });
}

function editNote(note: PassageNote) {
  passageNoteEditorStore.openEditor({
    id: note.id,
    passages: note.passages,
    content: note.content,
    tags: note.tags,
  });
}

// The full editor saves on its own; pick up its changes once it closes.
watch(() => passageNoteEditorStore.open, (open, wasOpen) => {
  if (wasOpen && !open) {
    selection.value = null;
    rail.value?.clearDraft();
    void reloadNotes();
  }
});

onMounted(async () => {
  await useAppInitStore().loadUserData();
});
</script>

<style scoped>
.reader-page__toolbar {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  margin-bottom: var(--mbl-space-md);
}

.reader-page__title {
  flex: 1;
  margin: 0;
  text-align: center;
}

.reader-page__book-link {
  color: inherit;
}

.reader-page__nav,
.reader-page__nav-placeholder {
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  font-size: 1.4rem;
}

.reader-page__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22rem;
  gap: var(--mbl-space-xl);
  align-items: start;
}

.reader-page__text {
  padding: var(--mbl-space-xl) var(--mbl-space-2xl);
}

.reader-page__notice {
  margin-bottom: var(--mbl-space-md);
}

.reader-page__rail {
  position: sticky;
  top: calc(var(--site-nav-height) + var(--mbl-space-md));
  max-height: calc(100dvh - var(--site-nav-height) - var(--mbl-space-xl));
  overflow-y: auto;
}

.reader-page__loading {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.reader-page__loading-line {
  height: 1rem;
  border-radius: var(--mbl-radius-sm);
  background: var(--mbl-bg-muted);
}

.reader-page__loading-line:last-child {
  width: 60%;
}

.reader-page__error {
  text-align: center;
}

.reader-page__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mbl-space-md);
  margin-top: var(--mbl-space-xl);
  padding-top: var(--mbl-space-lg);
  border-top: 1px solid var(--mbl-border-soft);
}

.reader-page__next-link {
  margin-left: auto;
  font-weight: 600;
}

@mixin mbl-mobile {
  .reader-page {
    /* Room for the notes drawer pinned to the bottom of the screen. */
    padding-bottom: calc(var(--mbl-page-bottom) + 4rem);
  }

  .reader-page__layout {
    display: block;
  }

  .reader-page__text {
    padding: var(--mbl-space-lg) var(--mbl-space-md);
  }

  .reader-page__rail {
    position: fixed;
    top: auto;
    max-height: none;
    overflow-y: visible;
  }
}
</style>

<i18n lang="json">
{
  "en": {
    "previous_chapter": "Previous chapter",
    "next_chapter": "Next chapter",
    "load_failed": "Couldn't load this chapter.",
    "retry": "Try again",
    "mark_read": "Mark {passage} as read",
    "logged": "Logged {passage}",
    "log_failed": "Couldn't log your reading. Try again.",
    "note_saved": "Note saved",
    "note_failed": "Couldn't save your note. Try again."
  },
  "de": {
    "previous_chapter": "Vorheriges Kapitel",
    "next_chapter": "Nächstes Kapitel",
    "load_failed": "Dieses Kapitel konnte nicht geladen werden.",
    "retry": "Erneut versuchen",
    "mark_read": "{passage} als gelesen markieren",
    "logged": "{passage} protokolliert",
    "log_failed": "Lesen konnte nicht protokolliert werden. Versuche es erneut.",
    "note_saved": "Notiz gespeichert",
    "note_failed": "Notiz konnte nicht gespeichert werden. Versuche es erneut."
  },
  "es": {
    "previous_chapter": "Capítulo anterior",
    "next_chapter": "Capítulo siguiente",
    "load_failed": "No se pudo cargar este capítulo.",
    "retry": "Intentar de nuevo",
    "mark_read": "Marcar {passage} como leído",
    "logged": "{passage} registrado",
    "log_failed": "No se pudo registrar tu lectura. Inténtalo de nuevo.",
    "note_saved": "Nota guardada",
    "note_failed": "No se pudo guardar tu nota. Inténtalo de nuevo."
  },
  "fr": {
    "previous_chapter": "Chapitre précédent",
    "next_chapter": "Chapitre suivant",
    "load_failed": "Impossible de charger ce chapitre.",
    "retry": "Réessayer",
    "mark_read": "Marquer {passage} comme lu",
    "logged": "{passage} enregistré",
    "log_failed": "Impossible d'enregistrer votre lecture. Réessayez.",
    "note_saved": "Note enregistrée",
    "note_failed": "Impossible d'enregistrer votre note. Réessayez."
  },
  "ko": {
    "previous_chapter": "이전 장",
    "next_chapter": "다음 장",
    "load_failed": "이 장을 불러오지 못했습니다.",
    "retry": "다시 시도",
    "mark_read": "{passage} 읽음으로 표시",
    "logged": "{passage} 기록됨",
    "log_failed": "읽기를 기록하지 못했습니다. 다시 시도하세요.",
    "note_saved": "노트가 저장되었습니다",
    "note_failed": "노트를 저장하지 못했습니다. 다시 시도하세요."
  },
  "pt": {
    "previous_chapter": "Capítulo anterior",
    "next_chapter": "Próximo capítulo",
    "load_failed": "Não foi possível carregar este capítulo.",
    "retry": "Tentar novamente",
    "mark_read": "Marcar {passage} como lido",
    "logged": "{passage} registrado",
    "log_failed": "Não foi possível registrar sua leitura. Tente novamente.",
    "note_saved": "Nota salva",
    "note_failed": "Não foi possível salvar sua nota. Tente novamente."
  },
  "uk": {
    "previous_chapter": "Попередній розділ",
    "next_chapter": "Наступний розділ",
    "load_failed": "Не вдалося завантажити цей розділ.",
    "retry": "Спробувати ще раз",
    "mark_read": "Позначити {passage} як прочитане",
    "logged": "{passage} записано",
    "log_failed": "Не вдалося записати читання. Спробуйте ще раз.",
    "note_saved": "Запис збережено",
    "note_failed": "Не вдалося зберегти запис. Спробуйте ще раз."
  }
}
</i18n>
