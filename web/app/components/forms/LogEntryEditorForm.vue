<template>
  <form data-testid="log-entry-editor" @submit.prevent>
    <div class="log-entry-editor__field">
      <label for="model-date">{{ t('date') }}</label>
      <input id="model-date" data-testid="log-entry-editor-date" :value="logEntry.date" type="date" @change="updateDate">
    </div>
    <div class="log-entry-editor__field">
      <span class="log-entry-editor__label">{{ t('passage') }}</span>
      <button
        type="button"
        class="log-entry-editor__passage"
        data-testid="passage-field"
        @click="emit('pick')"
      >
        <span v-if="range" class="log-entry-editor__passage-text">
          <strong data-testid="log-entry-editor-preview">{{ displayRange }}</strong>
          <small>{{ t('verse_count', verseCount) }}</small>
        </span>
        <span v-else class="log-entry-editor__placeholder" data-testid="log-entry-editor-preview">{{ t('choose_passage') }}</span>
        <span class="log-entry-editor__change">{{ range ? t('change') : '' }} ›</span>
      </button>
    </div>
    <div v-if="errors._form" class="form-error">
      {{ formErrorMessage }}
    </div>
  </form>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';

const emit = defineEmits<{ pick: [] }>();

const { t, te, locale } = useI18n();
const logEntryEditorStore = useLogEntryEditorStore();
const logEntry = computed(() => logEntryEditorStore.logEntry);
const errors = computed(() => logEntryEditorStore.errors);

const formErrorMessage = computed(() => {
  const key = `api_error.${errors.value._form?.code ?? 'unknown_error'}`;
  return te(key) ? t(key) : t('could_not_save');
});

const range = computed(() => {
  const { startVerseId, endVerseId } = logEntry.value ?? {};
  return startVerseId && endVerseId ? { startVerseId, endVerseId } : null;
});

const displayRange = computed(() =>
  range.value ? Bible.displayVerseRange(range.value.startVerseId, range.value.endVerseId, locale.value) : '',
);

const verseCount = computed(() =>
  range.value ? Bible.countRangeVerses(range.value.startVerseId, range.value.endVerseId) : 0,
);

const updateDate = (event: Event) => {
  logEntryEditorStore.updateDate((event.target as HTMLInputElement).value);
};
</script>

<style scoped>
form {
  margin: 0 auto;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-lg);
  padding-top: var(--mbl-space-xs);
}

.form-error {
  color: var(--mbl-danger);
  font-size: 0.875rem;
}

.log-entry-editor__field {
  display: flex;
  flex-direction: column;
  position: relative;
}

form label,
.log-entry-editor__label {
  position: absolute;
  top: -0.5rem;
  left: 0.75rem;
  color: var(--mbl-link-bright);
  background-color: var(--mbl-bg);
  padding: 0 var(--mbl-space-2xs);
  border-radius: var(--mbl-radius-sm);
  font-size: 0.875rem;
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
  background-color: var(--mbl-bg);
}

form input:focus,
.log-entry-editor__passage:focus-visible {
  border-color: var(--primary-color);
  outline: none;
}

.log-entry-editor__passage {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  width: 100%;
  min-height: 3.5rem;
  padding: var(--mbl-space-sm);
  padding-top: var(--mbl-space-md);
  border: 2px solid var(--mbl-border-strong);
  border-radius: var(--mbl-radius-sm);
  background: var(--mbl-bg);
  color: var(--mbl-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.log-entry-editor__passage:hover {
  border-color: var(--mbl-range-border);
}

.log-entry-editor__passage-text {
  flex: 1;
  min-width: 0;
}

.log-entry-editor__passage-text strong {
  display: block;
  font-size: 1.125rem;
  color: var(--mbl-text-strong);
}

.log-entry-editor__passage-text small {
  font-size: 0.75rem;
  color: var(--mbl-text-muted);
}

.log-entry-editor__placeholder {
  flex: 1;
  color: var(--mbl-text-muted);
}

.log-entry-editor__change {
  flex: none;
  color: var(--mbl-link);
  font-weight: 600;
  font-size: 0.875rem;
  white-space: nowrap;
}
</style>

<i18n lang="json">
{
  "en": {
    "date": "Date",
    "passage": "Passage",
    "choose_passage": "Choose a passage",
    "change": "Change",
    "verse_count": "{n} verse | {n} verses",
    "could_not_save": "The entry could not be saved."
  },
  "de": {
    "date": "Datum",
    "passage": "Abschnitt",
    "choose_passage": "Abschnitt wählen",
    "change": "Ändern",
    "verse_count": "{n} Vers | {n} Verse",
    "could_not_save": "Der Eintrag konnte nicht gespeichert werden."
  },
  "es": {
    "date": "Fecha",
    "passage": "Pasaje",
    "choose_passage": "Elegir un pasaje",
    "change": "Cambiar",
    "verse_count": "{n} versículo | {n} versículos",
    "could_not_save": "La entrada no se pudo guardar."
  },
  "fr": {
    "date": "Date",
    "passage": "Passage",
    "choose_passage": "Choisir un passage",
    "change": "Modifier",
    "verse_count": "{n} verset | {n} versets",
    "could_not_save": "L'entrée n'a pas pu être enregistrée."
  },
  "ko": {
    "date": "일자",
    "passage": "본문",
    "choose_passage": "본문 선택",
    "change": "변경",
    "verse_count": "{n}절",
    "could_not_save": "항목을 저장할 수 없습니다."
  },
  "pt": {
    "date": "Data",
    "passage": "Passagem",
    "choose_passage": "Escolher uma passagem",
    "change": "Alterar",
    "verse_count": "{n} versículo | {n} versículos",
    "could_not_save": "A entrada não pôde ser salva."
  },
  "uk": {
    "date": "Дата",
    "passage": "Уривок",
    "choose_passage": "Виберіть уривок",
    "change": "Змінити",
    "verse_count": "{n} вірш | {n} вірші | {n} віршів",
    "could_not_save": "Не вдалося зберегти запис."
  }
}
</i18n>
