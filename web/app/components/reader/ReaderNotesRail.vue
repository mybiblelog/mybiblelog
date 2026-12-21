<template>
  <aside
    class="reader-notes-rail"
    :class="{ 'reader-notes-rail--expanded': isExpanded }"
    :aria-label="t('notes')"
    data-testid="reader-notes-rail"
  >
    <h2 class="reader-notes-rail__heading reader-notes-rail__title">
      {{ headerLabel }}
    </h2>
    <button
      type="button"
      class="reader-notes-rail__toggle"
      :aria-expanded="isExpanded ? 'true' : 'false'"
      data-testid="reader-notes-toggle"
      @click="expanded = !expanded"
    >
      <span class="reader-notes-rail__title">{{ headerLabel }}</span>
      <span class="reader-notes-rail__chevron" aria-hidden="true">{{ isExpanded ? '▾' : '▴' }}</span>
    </button>

    <div class="reader-notes-rail__body">
      <form
        v-if="selectionLabel"
        class="reader-notes-rail__composer"
        data-testid="reader-note-composer"
        @submit.prevent="submit"
      >
        <label class="reader-notes-rail__composer-label" for="reader-note-draft">
          {{ t('new_note', { passage: selectionLabel }) }}
        </label>
        <p class="reader-notes-rail__hint mbl-text-small">
          {{ t('extend_hint') }}
        </p>
        <textarea
          id="reader-note-draft"
          v-model="draft"
          class="mbl-textarea reader-notes-rail__draft"
          rows="4"
          :placeholder="t('placeholder')"
          data-testid="reader-note-draft"
        />
        <div class="reader-notes-rail__composer-actions">
          <button type="button" class="mbl-button mbl-button--sm mbl-button--text" @click="emit('markRead')">
            {{ t('mark_read') }}
          </button>
          <button type="button" class="mbl-button mbl-button--sm mbl-button--text" @click="emit('moreOptions', draft)">
            {{ t('more_options') }}
          </button>
          <span class="reader-notes-rail__spacer" />
          <button type="button" class="mbl-button mbl-button--sm mbl-button--light" @click="cancel">
            {{ t('cancel') }}
          </button>
          <button
            type="submit"
            class="mbl-button mbl-button--sm mbl-button--primary"
            :disabled="saving || !draft.trim()"
            data-testid="reader-note-save"
          >
            {{ t('save') }}
          </button>
        </div>
      </form>

      <reader-note-card
        v-for="{ note } in chapterNotes"
        :key="note.id"
        :note="note"
        :active="note.id === focusedNoteId"
        @focus="emit('focusNote', note.id === focusedNoteId ? null : note.id)"
        @edit="emit('editNote', note)"
      />

      <p v-if="!selectionLabel" class="reader-notes-rail__empty mbl-text-small">
        {{ t('empty') }}
      </p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { ChapterNote, PassageNote } from '@mybiblelog/shared';
import ReaderNoteCard from '~/components/reader/ReaderNoteCard.vue';

const props = defineProps<{
  chapterNotes: ChapterNote<PassageNote>[];
  /** The selected verses as a reference; set, the composer shows. */
  selectionLabel: string;
  focusedNoteId: string | null;
  saving?: boolean;
}>();

const emit = defineEmits<{
  save: [content: string];
  cancel: [];
  markRead: [];
  moreOptions: [draft: string];
  focusNote: [noteId: string | null];
  editNote: [note: PassageNote];
}>();

const { t } = useI18n();

const draft = ref('');
// Only matters on narrow screens, where the rail is a drawer; it always opens
// for the composer so a selection never hides the box you type in.
const expanded = ref(false);
const isExpanded = computed(() => expanded.value || Boolean(props.selectionLabel));

const headerLabel = computed(() => t('notes_count', { count: props.chapterNotes.length }, props.chapterNotes.length));

function submit() {
  if (!draft.value.trim()) { return; }
  emit('save', draft.value);
}

function cancel() {
  draft.value = '';
  emit('cancel');
}

/** Empties the composer, e.g. once its note has been saved. */
function clearDraft() {
  draft.value = '';
}

defineExpose({ clearDraft });
</script>

<style scoped>
.reader-notes-rail {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.reader-notes-rail__toggle {
  /* Phone-only: the drawer's open/close control. */
  display: none;
  align-items: center;
  gap: var(--mbl-space-xs);
  width: 100%;
  min-height: 2.75rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--mbl-text-strong);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.reader-notes-rail__heading {
  margin: 0;
  line-height: 2.75rem;
}

.reader-notes-rail__title {
  flex: 1;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--mbl-text-muted);
}

.reader-notes-rail__body {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-sm);
}

.reader-notes-rail__composer {
  padding: var(--mbl-space-md);
  border: 2px solid var(--mbl-link);
  border-radius: var(--mbl-radius-xl);
  background: var(--mbl-bg-elevated);
}

.reader-notes-rail__composer-label {
  display: block;
  font-weight: 700;
  color: var(--mbl-link);
}

.reader-notes-rail__hint {
  margin: var(--mbl-space-3xs) 0 var(--mbl-space-xs);
  color: var(--mbl-text-muted);
}

.reader-notes-rail__draft {
  resize: vertical;
}

.reader-notes-rail__composer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mbl-space-2xs);
  margin-top: var(--mbl-space-xs);
}

.reader-notes-rail__spacer {
  flex: 1;
}

.reader-notes-rail__empty {
  margin: 0;
  text-align: center;
  color: var(--mbl-text-muted);
}

/* On phones the rail is a drawer pinned to the bottom of the screen. */
@mixin mbl-mobile {
  .reader-notes-rail {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: var(--z-index-action-button);
    gap: 0;
    max-height: 3.5rem;
    padding: 0 var(--mbl-space-md);
    border-top: 1px solid var(--mbl-border);
    border-radius: var(--mbl-radius-sheet) var(--mbl-radius-sheet) 0 0;
    background: var(--mbl-bg);
    box-shadow: var(--mbl-shadow-panel);
  }

  .reader-notes-rail--expanded {
    max-height: 55dvh;
  }

  .reader-notes-rail__heading {
    display: none;
  }

  .reader-notes-rail__toggle {
    display: flex;
    flex: none;
    min-height: 3.5rem;
  }

  .reader-notes-rail__body {
    overflow-y: auto;
    padding-bottom: var(--mbl-space-md);
  }

  .reader-notes-rail:not(.reader-notes-rail--expanded) .reader-notes-rail__body {
    display: none;
  }
}
</style>

<i18n lang="json">
{
  "en": {
    "notes": "Notes",
    "notes_count": "No notes in this chapter | 1 note in this chapter | {count} notes in this chapter",
    "new_note": "New note on {passage}",
    "extend_hint": "Tap more verses to change the range.",
    "placeholder": "What stood out to you?",
    "mark_read": "Mark as read",
    "more_options": "More options",
    "cancel": "Cancel",
    "save": "Save",
    "empty": "Select verses in the text to add a note."
  },
  "de": {
    "notes": "Notizen",
    "notes_count": "Keine Notizen in diesem Kapitel | 1 Notiz in diesem Kapitel | {count} Notizen in diesem Kapitel",
    "new_note": "Neue Notiz zu {passage}",
    "extend_hint": "Tippe auf weitere Verse, um den Bereich zu ändern.",
    "placeholder": "Was ist dir aufgefallen?",
    "mark_read": "Als gelesen markieren",
    "more_options": "Weitere Optionen",
    "cancel": "Abbrechen",
    "save": "Speichern",
    "empty": "Wähle Verse im Text aus, um eine Notiz hinzuzufügen."
  },
  "es": {
    "notes": "Notas",
    "notes_count": "No hay notas en este capítulo | 1 nota en este capítulo | {count} notas en este capítulo",
    "new_note": "Nueva nota sobre {passage}",
    "extend_hint": "Toca más versículos para cambiar el rango.",
    "placeholder": "¿Qué te llamó la atención?",
    "mark_read": "Marcar como leído",
    "more_options": "Más opciones",
    "cancel": "Cancelar",
    "save": "Guardar",
    "empty": "Selecciona versículos en el texto para agregar una nota."
  },
  "fr": {
    "notes": "Notes",
    "notes_count": "Aucune note dans ce chapitre | 1 note dans ce chapitre | {count} notes dans ce chapitre",
    "new_note": "Nouvelle note sur {passage}",
    "extend_hint": "Touchez d'autres versets pour modifier la plage.",
    "placeholder": "Qu'est-ce qui vous a marqué ?",
    "mark_read": "Marquer comme lu",
    "more_options": "Plus d'options",
    "cancel": "Annuler",
    "save": "Enregistrer",
    "empty": "Sélectionnez des versets dans le texte pour ajouter une note."
  },
  "ko": {
    "notes": "노트",
    "notes_count": "이 장에 노트가 없습니다 | 이 장의 노트 1개 | 이 장의 노트 {count}개",
    "new_note": "{passage}에 대한 새 노트",
    "extend_hint": "다른 절을 눌러 범위를 바꾸세요.",
    "placeholder": "무엇이 마음에 와닿았나요?",
    "mark_read": "읽음으로 표시",
    "more_options": "더 많은 옵션",
    "cancel": "취소",
    "save": "저장",
    "empty": "본문에서 절을 선택하면 노트를 추가할 수 있습니다."
  },
  "pt": {
    "notes": "Notas",
    "notes_count": "Nenhuma nota neste capítulo | 1 nota neste capítulo | {count} notas neste capítulo",
    "new_note": "Nova nota sobre {passage}",
    "extend_hint": "Toque em mais versículos para mudar o intervalo.",
    "placeholder": "O que chamou sua atenção?",
    "mark_read": "Marcar como lido",
    "more_options": "Mais opções",
    "cancel": "Cancelar",
    "save": "Salvar",
    "empty": "Selecione versículos no texto para adicionar uma nota."
  },
  "uk": {
    "notes": "Записи",
    "notes_count": "У цьому розділі немає записів | 1 запис у цьому розділі | {count} записів у цьому розділі",
    "new_note": "Новий запис до {passage}",
    "extend_hint": "Торкніться інших віршів, щоб змінити діапазон.",
    "placeholder": "Що привернуло вашу увагу?",
    "mark_read": "Позначити як прочитане",
    "more_options": "Більше опцій",
    "cancel": "Скасувати",
    "save": "Зберегти",
    "empty": "Виділіть вірші в тексті, щоб додати запис."
  }
}
</i18n>
