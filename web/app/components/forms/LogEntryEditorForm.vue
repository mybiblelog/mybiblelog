<template>
  <form data-testid="log-entry-editor">
    <div class="passage-preview" data-testid="log-entry-editor-preview">
      {{ displayEditorVerseRange || t('preview_passage') }}
    </div>
    <div>
      <label for="model-date">{{ tc('form.date') }}</label>
      <input id="model-date" data-testid="log-entry-editor-date" :value="logEntry.date" type="date" @change="updateDate">
    </div>
    <div>
      <label for="model-book">{{ t('book') }}</label>
      <select
        id="model-book"
        :key="`book-${formBook}`"
        :value="formBook"
        @change="onSelectBook"
      >
        <option disabled value="0" selected>
          {{ t('choose_book') }}
        </option>
        <option v-for="book in books" :key="book.bibleOrder" :value="book.bibleOrder">
          {{ displayBookName(book.bibleOrder) }}
        </option>
      </select>
    </div>
    <div>
      <label for="model-startChapter">{{ t('start_chapter') }}</label>
      <select
        id="model-startChapter"
        ref="startChapterRef"
        :key="`start-chapter-${formBook}-${formStartChapter}`"
        :value="formStartChapter"
        :disabled="formBook === 0"
        @change="onSelectStartChapter"
      >
        <option disabled value="0" selected>
          {{ t('choose_start_chapter') }}
        </option>
        <option v-for="chapter in startChapters" :key="chapter" :value="chapter">
          {{ chapter }}
        </option>
      </select>
    </div>
    <div>
      <label for="model-startVerse">{{ t('start_verse') }}</label>
      <select
        id="model-startVerse"
        :key="`start-verse-${formStartChapter}-${formStartVerse}`"
        :value="formStartVerse"
        :disabled="formStartChapter === 0"
        @change="onSelectStartVerse"
      >
        <option disabled value="0" selected>
          {{ t('choose_start_verse') }}
        </option>
        <option v-for="verse in startVerses" :key="verse" :value="verse">
          {{ verse }}
        </option>
      </select>
    </div>
    <div>
      <label for="model-endChapter">{{ t('end_chapter') }}</label>
      <select
        id="model-endChapter"
        ref="endChapterRef"
        :key="`end-chapter-${formStartChapter}-${formEndChapter}`"
        :value="formEndChapter"
        :disabled="formStartVerse === 0"
        @change="onSelectEndChapter"
      >
        <option disabled value="0" selected>
          {{ t('choose_end_chapter') }}
        </option>
        <option v-for="chapter in endChapters" :key="chapter" :value="chapter">
          {{ chapter }}
        </option>
      </select>
    </div>
    <div>
      <label for="model-endVerse">{{ t('end_verse') }}</label>
      <select
        id="model-endVerse"
        ref="endVerseRef"
        :key="`end-verse-${formEndChapter}`"
        :value="formEndVerse"
        :disabled="formEndChapter === 0"
        @change="onSelectEndVerse"
      >
        <option disabled value="0" selected>
          {{ t('choose_end_verse') }}
        </option>
        <option v-for="verse in endVerses" :key="verse" :value="verse">
          {{ verse }}
        </option>
      </select>
    </div>
    <div v-if="errors._form" class="form-error">
      {{ formErrorMessage }}
    </div>
  </form>
</template>

<script setup lang="ts">
import { Bible, PassageSelection } from '@mybiblelog/shared';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { useUserSettingsStore } from '~/stores/user-settings';

const { t, locale } = useTranslation('log', { keyPrefix: 'logEntryEditorForm' });
const { t: tc } = useTranslation('common');
const logEntryEditorStore = useLogEntryEditorStore();
const logEntry = computed(() => logEntryEditorStore.logEntry);
const errors = computed(() => logEntryEditorStore.errors);

const { t: tApiError, te: hasApiError } = useTranslation('errors', { keyPrefix: 'api_error' });
const formErrorMessage = computed(() => {
  const code = errors.value._form?.code ?? 'unknown_error';
  return hasApiError(code) ? tApiError(code) : t('could_not_save');
});

const userSettingsStore = useUserSettingsStore();
const books = computed(() =>
  Bible.getBooksForCanon(userSettingsStore.settings.includeDeuterocanonical),
);
const startChapterRef = ref<HTMLSelectElement | null>(null);
const endChapterRef = ref<HTMLSelectElement | null>(null);
const endVerseRef = ref<HTMLSelectElement | null>(null);

const formBook = computed(() => {
  if (logEntry.value?.book) { return logEntry.value.book; }
  if (logEntry.value?.startVerseId) { return Bible.parseVerseId(logEntry.value.startVerseId).book; }
  return 0;
});

const formStartChapter = computed(() => {
  if (logEntry.value?.startVerseId) { return Bible.parseVerseId(logEntry.value.startVerseId).chapter; }
  return 0;
});

const formStartVerse = computed(() => {
  if (logEntry.value?.startVerseId) { return Bible.parseVerseId(logEntry.value.startVerseId).verse; }
  return 0;
});

const formEndChapter = computed(() => {
  if (logEntry.value?.endVerseId) { return Bible.parseVerseId(logEntry.value.endVerseId).chapter; }
  return 0;
});

const formEndVerse = computed(() => {
  if (logEntry.value?.endVerseId) { return Bible.parseVerseId(logEntry.value.endVerseId).verse; }
  return 0;
});

const passageOptions = computed(() => PassageSelection.buildPassageOptions({
  book: formBook.value,
  startChapter: formStartChapter.value,
  startVerse: formStartVerse.value,
  endChapter: formEndChapter.value,
  endVerse: formEndVerse.value,
}));

const startChapters = computed(() => passageOptions.value.startChapters);
const startVerses = computed(() => passageOptions.value.startVerses);
const endChapters = computed(() => passageOptions.value.endChapters);
const endVerses = computed(() => passageOptions.value.endVerses);

const displayEditorVerseRange = computed(() => {
  if (logEntry.value?.startVerseId && logEntry.value?.endVerseId) {
    return Bible.displayVerseRange(logEntry.value.startVerseId, logEntry.value.endVerseId, locale.value);
  }
  return null;
});

const displayBookName = (bookIndex: number) => Bible.getBookName(bookIndex, locale.value);

const updateDate = (event: Event) => {
  logEntryEditorStore.updateDate((event.target as HTMLInputElement).value);
};

const onSelectBook = (event: Event) => {
  const bookIndex = parseInt((event.target as HTMLSelectElement).value, 10);
  logEntryEditorStore.selectBook(bookIndex);
  nextTick(() => { startChapterRef.value?.focus(); });
};

const onSelectStartChapter = (event: Event) => {
  const chapterIndex = parseInt((event.target as HTMLSelectElement).value, 10);
  logEntryEditorStore.selectStartChapter(chapterIndex);
};

const onSelectStartVerse = (event: Event) => {
  const verseIndex = parseInt((event.target as HTMLSelectElement).value, 10);
  logEntryEditorStore.selectStartVerse(verseIndex);
};

const onSelectEndChapter = (event: Event) => {
  const chapterIndex = parseInt((event.target as HTMLSelectElement).value, 10);
  logEntryEditorStore.selectEndChapter(chapterIndex);
  nextTick(() => { endVerseRef.value?.focus(); });
};

const onSelectEndVerse = (event: Event) => {
  const verseIndex = parseInt((event.target as HTMLSelectElement).value, 10);
  logEntryEditorStore.selectEndVerse(verseIndex);
};
</script>

<style scoped>
form {
  margin: 0 auto;
  max-width: 200px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: var(--mbl-space-md);
}

@media screen and (min-width: 550px) {
  form {
    max-width: 400px;
    row-gap: var(--mbl-space-md);
  }
}

.form-error {
  grid-column: span 2;
  color: var(--mbl-danger);
  font-size: 0.875rem;
  margin-top: var(--mbl-space-xs);
}

.passage-preview {
  grid-column: span 2;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-xs);
  color: var(--mbl-on-accent);
  background: var(--mbl-link-bright);
  border-radius: var(--mbl-radius-sm);
  font-weight: bold;
}

form > div {
  display: flex;
  flex-direction: column;
  position: relative;
}

form label {
  position: absolute;
  top: -0.5rem;
  left: 0.75rem;
  color: var(--mbl-link-bright);
  background-color: var(--mbl-bg);
  padding: 0 var(--mbl-space-2xs);
  border-radius: var(--mbl-radius-sm);
  z-index: 1;
  pointer-events: none;
}

/* min-height, not height: the floating label's top padding leaves too little room for the line box, and Firefox/Safari clip the value. */
form input {
  flex-grow: 1;
  font-size: 16px;
  line-height: 1.25;
  min-height: 3rem;
  padding: var(--mbl-space-xs);
  padding-top: var(--mbl-space-lg);
  border: 2px solid var(--mbl-border-strong);
  width: unset;
  border-radius: var(--mbl-radius-sm);
  box-sizing: border-box;
  color: var(--mbl-text);
}

form select {
  flex-grow: 1;
  font-size: 16px;
  line-height: 1.25;
  min-height: 3rem;
  padding: var(--mbl-space-xs);
  padding-top: var(--mbl-space-lg);
  border: 2px solid var(--mbl-border-strong);
  width: unset;
  border-radius: var(--mbl-radius-sm);
  box-sizing: border-box;
  color: var(--mbl-text);
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23666' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.5rem center;
  padding-right: var(--mbl-space-2xl);
}


form select:focus, form input:focus {
  border-color: var(--primary-color);
  outline: none;
}

form input:not(:disabled),
form select:not(:disabled) {
  background-color: var(--mbl-bg);
}

[data-theme="dark"] form select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23f5f5f5' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) form select {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23f5f5f5' d='M6 9L1 4h10z'/%3E%3C/svg%3E");
  }
}

/* 549, not 550 — complements the `min-width: 550px` rule above, which would
   otherwise also match at exactly 550px. */
@media screen and (max-width: 549px) {
  form {
    display: flex;
    flex-direction: column;
  }

  form > div:not(:last-child) {
    margin-bottom: var(--mbl-space-xs);
  }
}
</style>
