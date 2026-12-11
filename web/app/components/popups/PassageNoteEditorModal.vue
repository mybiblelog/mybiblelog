<template>
  <app-modal :open="store.open" :title="store.passageNote.id ? t('edit_note') : t('new_note')" @close="handleClose">
    <template #content>
      <passage-picker
        v-if="picking"
        :initial="pickingIndex === null ? null : passageAt(pickingIndex)"
        :removable="pickingIndex !== null"
        @commit="onPickerCommit"
        @cancel="closePicker"
        @remove="onPickerRemove"
      />
      <form v-else data-testid="note-editor" @submit.prevent="handleSave">
        <div v-if="formError" class="mbl-help mbl-help--danger">
          {{ formErrorMessage }}
        </div>

        <div class="mbl-field">
          <label class="mbl-label">{{ t('passages') }}</label>
          <div class="passage-chips">
            <button
              v-for="(passage, index) in store.passageNote.passages"
              :key="index"
              type="button"
              class="passage-chip"
              :title="t('edit_passage')"
              :data-testid="`note-editor-passage-${index}`"
              @click.prevent="openPicker(index)"
            >
              {{ displayVerseRange(passage) }}
            </button>
            <button
              type="button"
              class="passage-chip passage-chip--add"
              data-testid="note-editor-add-passage"
              @click.prevent="openPicker(null)"
            >
              ＋ {{ store.passageNote.passages.length ? t('add_another') : t('add_passage') }}
            </button>
          </div>
          <p v-if="store.passageNote.passages.length" class="mbl-help passage-chips__hint">
            {{ t('edit_passage_hint') }}
          </p>
        </div>

        <div class="mbl-field">
          <label class="mbl-label">{{ t('content') }}</label>
          <div class="mbl-control">
            <textarea
              class="mbl-textarea"
              data-testid="note-editor-content"
              :value="store.passageNote.content"
              maxlength="3000"
              rows="6"
              @input="onContentInput"
            />
            <p class="mbl-help">
              {{ store.passageNote.content.length }}/3000 {{ t('characters') }}
            </p>
          </div>
        </div>

        <div class="mbl-field">
          <label class="mbl-label">{{ t('tags') }}</label>
          <div class="passage-note-editor-tags">
            <div class="passage-note-editor-tags__selected">
              <passage-note-tag-pill v-for="tag in selectedTags" :key="tag.id" :tag="tag" />
              <em v-if="!selectedTags.length" class="passage-note-editor-tags__none">
                {{ t('no_tags_selected') }}
              </em>
            </div>
            <div class="passage-note-editor-tags__actions">
              <button
                class="mbl-button mbl-button--sm"
                type="button"
                data-testid="note-editor-manage-tags"
                @click.prevent="openManageTags"
              >
                {{ t('manage_tags') }}
              </button>
            </div>
          </div>
        </div>
      </form>
    </template>
    <template v-if="!picking" #footer>
      <button
        class="mbl-button mbl-button--primary"
        type="button"
        data-testid="note-editor-submit"
        :disabled="!isValid || store.submitting"
        @click="handleSave"
      >
        {{ store.passageNote.id ? t('save') : t('add') }}
      </button>
      <button class="mbl-button mbl-button--light" type="button" @click="handleClose">
        {{ t('close') }}
      </button>
    </template>
  </app-modal>

  <passage-note-manage-tags-modal
    :open="showManageTagsModal"
    :passage-note-tags="allTags"
    :selected-tag-ids="draftSelectedTagIds"
    @change="draftSelectedTagIds = $event"
    @done="applyManageTags"
    @cancel="closeManageTags"
  />
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import type { ApiErrorDetail } from '~/helpers/api-error';
import AppModal from '~/components/popups/AppModal.vue';
import PassagePicker from '~/components/forms/PassagePicker.vue';
import PassageNoteTagPill from '~/components/notes/PassageNoteTagPill.vue';
import PassageNoteManageTagsModal from '~/components/popups/PassageNoteManageTagsModal.vue';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { usePassageNoteTagsStore } from '~/stores/passage-note-tags';

const { t, te, locale } = useI18n();
const { $terr } = useNuxtApp();
const store = usePassageNoteEditorStore();
const passageNoteTagsStore = usePassageNoteTagsStore();

const formError = ref<ApiErrorDetail | null>(null);
// The passage picker replaces the form inside the same modal rather than
// stacking a second one. `pickingIndex` is the passage being edited, or null
// when adding a new one.
const picking = ref(false);
const pickingIndex = ref<number | null>(null);
const showManageTagsModal = ref(false);
const draftSelectedTagIds = ref<Array<string>>([]);

const allTags = computed(() => passageNoteTagsStore.passageNoteTags ?? []);

// Save failures surface as an `ApiErrorDetail` ({ field, code }), so the code has
// to be translated — rendering the detail itself prints "[object Object]".
const formErrorMessage = computed(() => {
  if (!formError.value) { return ''; }
  const key = `api_error.${formError.value.code}`;
  return te(key) ? $terr(formError.value) : t('could_not_save');
});

const selectedTags = useResolvedPassageNoteTags(() => store.passageNote.tags ?? [], {
  tags: allTags,
  placeholderLabel: () => t('loading'),
});

const isValid = computed(() => {
  // A note requires at least passages OR content to be populated.
  return Boolean(store.passageNote.content.length || store.passageNote.passages.length);
});

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

type VerseRange = { startVerseId: number; endVerseId: number };

// Stored passages may still be the `{ empty: true }` placeholder shape.
function asRange(passage: object | undefined): VerseRange | null {
  const { startVerseId, endVerseId } = (passage ?? {}) as Partial<VerseRange>;
  return startVerseId && endVerseId ? { startVerseId, endVerseId } : null;
}

function displayVerseRange(passage: object) {
  const range = asRange(passage);
  return range ? Bible.displayVerseRange(range.startVerseId, range.endVerseId, locale.value) : '';
}

function passageAt(index: number): VerseRange | null {
  return asRange(store.passageNote.passages[index]);
}

function openPicker(index: number | null) {
  pickingIndex.value = index;
  picking.value = true;
}

function closePicker() {
  picking.value = false;
  pickingIndex.value = null;
}

function onPickerCommit(range: VerseRange) {
  const updated = clone(store.passageNote);
  if (pickingIndex.value === null) {
    updated.passages.push({ ...range });
  }
  else {
    updated.passages.splice(pickingIndex.value, 1, { ...range });
  }
  store.updatePassageNote(updated);
  closePicker();
}

// Removing happens inside the picker, a deliberate step on that passage, and
// nothing is saved until the note is, so it needs no extra confirmation.
function onPickerRemove() {
  if (pickingIndex.value !== null) {
    const updated = clone(store.passageNote);
    updated.passages.splice(pickingIndex.value, 1);
    store.updatePassageNote(updated);
  }
  closePicker();
}

function onContentInput(e: Event) {
  const updated = clone(store.passageNote);
  updated.content = (e.target as HTMLTextAreaElement).value;
  store.updatePassageNote(updated);
}

function updateSelectedTags(tagIds: Array<string>) {
  const updated = clone(store.passageNote);
  updated.tags = tagIds;
  store.updatePassageNote(updated);
}

function openManageTags() {
  draftSelectedTagIds.value = clone(store.passageNote.tags ?? []);
  showManageTagsModal.value = true;
}

function closeManageTags() {
  showManageTagsModal.value = false;
}

function applyManageTags(tagIds: Array<string>) {
  updateSelectedTags(tagIds);
  closeManageTags();
}

async function handleSave() {
  if (!isValid.value) { return; }
  formError.value = null;
  const result = await store.savePassageNote();
  if (!result) {
    formError.value = store.errors?._form ?? { field: null, code: 'unknown_error' };
  }
}

async function handleClose() {
  // Escape / ✕ while picking backs out of the picker, not the whole editor.
  if (picking.value) {
    closePicker();
    return;
  }
  await store.closeEditor();
}

// Reset transient editing state whenever the editor opens or closes.
watch(() => store.open, () => {
  closePicker();
  showManageTagsModal.value = false;
  formError.value = null;
});
</script>

<style scoped>
.passage-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs);
}

.passage-chip {
  padding: 0.5em 0.85em;
  border: 1px solid var(--mbl-range-border);
  border-radius: var(--mbl-radius-lg);
  background: var(--mbl-range-bg);
  color: var(--mbl-text-strong);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.passage-chip:hover {
  border-color: var(--mbl-range-end-bg);
}

.passage-chip:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.passage-chip--add {
  border: 1.5px dashed var(--mbl-border-strong);
  background: none;
  color: var(--mbl-link);
}

.passage-chips__hint {
  margin-top: var(--mbl-space-2xs);
  color: var(--mbl-text-muted);
}

.passage-note-editor-tags {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--mbl-space-sm);
}

.passage-note-editor-tags__selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  flex: 1;
}

.passage-note-editor-tags__actions {
  flex-shrink: 0;
}

.passage-note-editor-tags__none {
  opacity: 0.8;
}
</style>

<i18n lang="json">
{
  "en": {
    "new_note": "New Note",
    "edit_note": "Edit Note",
    "passages": "Passages",
    "add_passage": "Add passage",
    "content": "Content",
    "characters": "characters",
    "tags": "Tags",
    "manage_tags": "Choose Tags",
    "no_tags_selected": "No tags selected",
    "loading": "Loading",
    "save": "Save",
    "add": "Save",
    "close": "Close",
    "could_not_save": "The note could not be saved.",
    "add_another": "Add another",
    "edit_passage": "Edit passage",
    "edit_passage_hint": "Tap a passage to change or remove it"
  },
  "de": {
    "new_note": "Neue Notiz",
    "edit_note": "Notiz bearbeiten",
    "passages": "Passagen",
    "add_passage": "Abschnitt hinzufügen",
    "content": "Inhalt",
    "characters": "Zeichen",
    "tags": "Tags",
    "manage_tags": "Tags auswählen",
    "no_tags_selected": "Keine Tags ausgewählt",
    "loading": "Laden",
    "save": "Speichern",
    "add": "Speichern",
    "close": "Schließen",
    "could_not_save": "Die Notiz konnte nicht gespeichert werden.",
    "add_another": "Weiteren hinzufügen",
    "edit_passage": "Abschnitt bearbeiten",
    "edit_passage_hint": "Tippe auf einen Abschnitt, um ihn zu ändern oder zu entfernen"
  },
  "es": {
    "new_note": "Nueva nota",
    "edit_note": "Editar nota",
    "passages": "Pasajes",
    "add_passage": "Añadir pasaje",
    "content": "Contenido",
    "characters": "caracteres",
    "tags": "Etiquetas",
    "manage_tags": "Elegir etiquetas",
    "no_tags_selected": "No hay etiquetas seleccionadas",
    "loading": "Cargando",
    "save": "Guardar",
    "add": "Guardar",
    "close": "Cerrar",
    "could_not_save": "La nota no se pudo guardar.",
    "add_another": "Añadir otro",
    "edit_passage": "Editar pasaje",
    "edit_passage_hint": "Toca un pasaje para cambiarlo o quitarlo"
  },
  "fr": {
    "new_note": "Nouvelle note",
    "edit_note": "Modifier la note",
    "passages": "Passages",
    "add_passage": "Ajouter un passage",
    "content": "Contenu",
    "characters": "caractères",
    "tags": "Tags",
    "manage_tags": "Choisir des tags",
    "no_tags_selected": "Aucune étiquette sélectionnée",
    "loading": "Chargement",
    "save": "Sauvegarder",
    "add": "Sauvegarder",
    "close": "Fermer",
    "could_not_save": "La note n'a pas pu être sauvegardée.",
    "add_another": "Ajouter un autre",
    "edit_passage": "Modifier le passage",
    "edit_passage_hint": "Touchez un passage pour le modifier ou le retirer"
  },
  "ko": {
    "new_note": "새 노트",
    "edit_note": "노트 편집",
    "passages": "구절",
    "add_passage": "본문 추가",
    "content": "내용",
    "characters": "자",
    "tags": "태그",
    "manage_tags": "태그 선택",
    "no_tags_selected": "선택된 태그 없음",
    "loading": "불러오는 중",
    "save": "저장",
    "add": "저장",
    "close": "닫기",
    "could_not_save": "노트를 저장할 수 없습니다.",
    "add_another": "다른 본문 추가",
    "edit_passage": "본문 수정",
    "edit_passage_hint": "본문을 눌러 변경하거나 삭제하세요"
  },
  "pt": {
    "new_note": "Nova nota",
    "edit_note": "Editar nota",
    "passages": "Passagens",
    "add_passage": "Adicionar passagem",
    "content": "Conteúdo",
    "characters": "caracteres",
    "tags": "Tags",
    "manage_tags": "Escolher tags",
    "no_tags_selected": "Nenhuma tag selecionada",
    "loading": "Carregando",
    "save": "Salvar",
    "add": "Salvar",
    "close": "Fechar",
    "could_not_save": "A nota não pôde ser salva.",
    "add_another": "Adicionar outra",
    "edit_passage": "Editar passagem",
    "edit_passage_hint": "Toque em uma passagem para alterá-la ou removê-la"
  },
  "uk": {
    "new_note": "Нова нотатка",
    "edit_note": "Редагувати нотатку",
    "passages": "Пасажі",
    "add_passage": "Додати уривок",
    "content": "Зміст",
    "characters": "символи",
    "tags": "Теги",
    "manage_tags": "Вибрати теги",
    "no_tags_selected": "Теги не вибрані",
    "loading": "Завантаження",
    "save": "Зберегти",
    "add": "Зберегти",
    "close": "Закрити",
    "could_not_save": "Не вдалося зберегти нотатку.",
    "add_another": "Додати ще",
    "edit_passage": "Редагувати уривок",
    "edit_passage_hint": "Торкніться уривка, щоб змінити або видалити його"
  }
}
</i18n>
