<template>
  <div class="passage-picker" data-testid="passage-picker">
    <div class="passage-picker__top">
      <header class="passage-picker__head">
        <button
          type="button"
          class="passage-picker__back"
          :aria-label="state.screen === 'books' ? t('close') : t('back')"
          data-testid="passage-picker-back"
          @click="onBack"
        >
          <span aria-hidden="true">{{ state.screen === 'books' ? '✕' : '‹' }}</span>
        </button>
        <div class="passage-picker__title">
          {{ title }}
          <small>{{ subtitle }}</small>
        </div>
        <template v-if="state.screen !== 'books'">
          <button
            v-if="removable"
            type="button"
            class="passage-picker__pill"
            data-testid="passage-picker-remove"
            @click="emit('remove')"
          >
            {{ t('remove') }}
          </button>
          <button
            type="button"
            class="passage-picker__pill"
            :class="{ 'is-on': state.wholeBook }"
            :aria-pressed="state.wholeBook"
            data-testid="passage-picker-whole-book"
            @click="onWholeBook"
          >
            {{ t('whole_book') }}
          </button>
        </template>
      </header>
      <div v-if="state.screen === 'passage' && chapterCount > 1" class="passage-picker__strip">
        <div class="passage-picker__strip-row">
          <span>
            <strong v-if="state.extending">{{ t('tap_end_chapter') }}</strong>
            <template v-else-if="state.startChapter === state.endChapter">{{ t('chapter_n', { n: state.startChapter }) }}</template>
            <template v-else>{{ t('chapters_n', { from: state.startChapter, to: state.endChapter }) }}</template>
          </span>
          <button
            type="button"
            class="passage-picker__pill"
            :class="{ 'is-on': state.extending }"
            :aria-pressed="state.extending"
            data-testid="passage-picker-through"
            @click="apply(PassagePicker.toggleThrough(state))"
          >
            {{ state.extending ? t('cancel') : t('through') }}
          </button>
        </div>
        <passage-picker-number-grid
          ref="stripRef"
          strip
          :count="chapterCount"
          :cell-class="stripCellClass"
          test-id-prefix="passage-picker-strip"
          @tap="apply(PassagePicker.tapStripChapter(state, $event))"
        />
      </div>
    </div>

    <!-- Books -->
    <div v-if="state.screen === 'books'" class="passage-picker__body">
      <div class="passage-picker__type">
        <input
          ref="typeInputRef"
          v-model="typedText"
          class="mbl-input"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          enterkeyhint="done"
          :placeholder="t('type_placeholder', { example: typeExample })"
          :aria-label="t('type_aria')"
          data-testid="passage-picker-input"
          @keydown.enter.prevent="commitTyped"
        >
        <button
          type="button"
          class="mbl-button mbl-button--primary"
          :disabled="!typedRange"
          data-testid="passage-picker-input-submit"
          @click="commitTyped"
        >
          {{ original ? t('update') : t('add') }}
        </button>
      </div>
      <p class="passage-picker__type-preview" aria-live="polite">
        <template v-if="typedRange">
          {{ describe(typedRange) }}
        </template>
        <template v-else-if="typedParse.hasText">
          {{ t('no_match') }}
        </template>
      </p>
      <book-name-grid :current="state.book" @select="onOpenBook" />
    </div>

    <!-- Chapters -->
    <div v-else-if="state.screen === 'chapters'" class="passage-picker__body">
      <p class="passage-picker__hint">
        {{ state.wholeBook ? t('whole_book_selected') : t('choose_chapter_hint') }}
      </p>
      <passage-picker-number-grid
        :count="chapterCount"
        :cell-class="() => (state.wholeBook ? 'is-in-range' : '')"
        test-id-prefix="passage-picker-chapter"
        @tap="apply(PassagePicker.pickChapter(state, $event))"
      />
    </div>

    <!-- Passage: chapter strip + verses -->
    <template v-else>
      <div class="passage-picker__body">
        <template v-if="state.startChapter === state.endChapter">
          <p class="passage-picker__hint">
            <template v-if="state.startVerse === null">
              {{ t('whole_chapter_selected') }}
            </template>
            <template v-else-if="state.versePending">
              {{ t('verse_pending') }}
            </template>
            <button v-else type="button" class="passage-picker__link" data-testid="passage-picker-reset-verses" @click="apply(PassagePicker.clearVerses(state))">
              {{ t('reset_whole_chapter') }}
            </button>
          </p>
          <passage-picker-number-grid
            ref="verseGridRef"
            draggable
            :count="verseCount(state.startChapter)"
            :cell-class="singleVerseClass"
            test-id-prefix="passage-picker-verse"
            @tap="apply(PassagePicker.tapVerse(state, $event))"
            @drag="(from, to) => apply(PassagePicker.selectVerseRange(state, from, to))"
          />
        </template>
        <template v-else>
          <p class="passage-picker__hint">
            {{ state.startVerse === null && state.endVerse === null ? t('whole_chapters_selected') : t('change_verses') }}
          </p>
          <h3 class="passage-picker__section">
            {{ t('start_verse_in', { n: state.startChapter }) }}
          </h3>
          <passage-picker-number-grid
            ref="verseGridRef"
            :count="verseCount(state.startChapter)"
            :cell-class="startVerseClass"
            test-id-prefix="passage-picker-start-verse"
            @tap="apply(PassagePicker.setStartVerse(state, $event))"
          />
          <h3 class="passage-picker__section">
            {{ t('end_verse_in', { n: state.endChapter }) }}
          </h3>
          <passage-picker-number-grid
            :count="verseCount(state.endChapter)"
            :cell-class="endVerseClass"
            test-id-prefix="passage-picker-end-verse"
            @tap="apply(PassagePicker.setEndVerse(state, $event))"
          />
        </template>
      </div>
    </template>

    <footer v-if="state.screen !== 'books' || original" class="passage-picker__foot">
      <div class="passage-picker__summary" data-testid="passage-picker-summary">
        <template v-if="current">
          {{ displayRange(current) }}
          <small v-if="changed && original">{{ t('was', { passage: displayRange(original) }) }}</small>
          <small v-else-if="original">{{ t('unchanged', { meta: describeCount(current) }) }}</small>
          <small v-else>{{ describeCount(current) }}</small>
        </template>
        <small v-else>
          {{ state.screen === 'books' ? t('pick_book') : t('pick_chapter') }}<template v-if="original"> · {{ t('was', { passage: displayRange(original) }) }}</template>
        </small>
      </div>
      <button
        v-if="original && (changed || !current)"
        type="button"
        class="mbl-button"
        data-testid="passage-picker-reset"
        @click="resetToInitial"
      >
        {{ t('reset') }}
      </button>
      <button
        type="button"
        class="mbl-button mbl-button--primary"
        :disabled="!current"
        data-testid="passage-picker-confirm"
        @click="confirm"
      >
        {{ confirmLabel }}
      </button>
    </footer>
  </div>
</template>

<script setup lang="ts">
import {
  Bible,
  PassagePicker,
  coerceVerseRange,
  parseVerseInput,
  type PassagePickerState,
} from '@mybiblelog/shared';
import BookNameGrid from '~/components/forms/BookNameGrid.vue';
import PassagePickerNumberGrid from '~/components/forms/PassagePickerNumberGrid.vue';

type VerseRange = { startVerseId: number; endVerseId: number };

const props = withDefaults(defineProps<{
  /** The value being edited, or null to pick a new passage. */
  initial?: VerseRange | null;
  /** Show a Remove button (e.g. for a passage already attached to a note). */
  removable?: boolean;
}>(), {
  initial: null,
  removable: false,
});

const emit = defineEmits<{
  /** A passage was chosen. Not fired when an edited value is confirmed unchanged. */
  commit: [range: VerseRange];
  /** Closed without changing anything. */
  cancel: [];
  remove: [];
}>();

const { t, locale } = useI18n();

const original = computed(() => coerceVerseRange(props.initial));
const state = ref<PassagePickerState>(PassagePicker.fromRange(original.value));

const typeInputRef = ref<HTMLInputElement | null>(null);
const stripRef = ref<{ revealCell: (n: number) => void } | null>(null);
const verseGridRef = ref<{ revealCell: (n: number) => void } | null>(null);
const typedText = ref('');

const chapterCount = computed(() => (state.value.book ? Bible.getBookChapterCount(state.value.book) : 0));
const verseCount = (chapter: number) => Bible.getChapterVerseCount(state.value.book, chapter);

// The books screen never shows a selection, even after going back to it.
const current = computed(() => (state.value.screen === 'books' ? null : PassagePicker.toRange(state.value)));
const changed = computed(() => Boolean(original.value && current.value && !PassagePicker.isSameRange(current.value, original.value)));

const confirmLabel = computed(() => {
  if (!original.value) { return t('add'); }
  return changed.value ? t('update') : t('done');
});

const bookName = computed(() => Bible.getBookName(state.value.book, locale.value));

const title = computed(() => {
  if (state.value.screen === 'books') {
    return original.value ? t('change_book') : t('choose_book');
  }
  return bookName.value;
});

const subtitle = computed(() => {
  if (state.value.screen === 'books') {
    return original.value
      ? t('currently', { passage: displayRange(original.value) })
      : t('books_subtitle');
  }
  if (state.value.wholeBook) { return t('whole_book'); }
  return t('chapter_count', chapterCount.value);
});

const displayRange = (range: VerseRange) => Bible.displayVerseRange(range.startVerseId, range.endVerseId, locale.value);

const describeCount = (range: VerseRange) => {
  const verses = t('verse_count', Bible.countRangeVerses(range.startVerseId, range.endVerseId));
  const start = Bible.parseVerseId(range.startVerseId).chapter;
  const end = Bible.parseVerseId(range.endVerseId).chapter;
  return end > start ? `${t('chapter_count', end - start + 1)} · ${verses}` : verses;
};

const describe = (range: VerseRange) => `${displayRange(range)} · ${describeCount(range)}`;

const typeExample = computed(() => displayRange({
  startVerseId: Bible.makeVerseId(43, 3, 16),
  endVerseId: Bible.makeVerseId(43, 3, 16),
}));

const typedParse = computed(() => parseVerseInput(typedText.value, { locale: locale.value, multiVerse: true }));
const typedRange = computed(() => (typedParse.value.isValid ? typedParse.value.range : null));

// --- cell painting -------------------------------------------------------

const stripCellClass = (c: number) => {
  const { startChapter, endChapter, extending } = state.value;
  const classes: string[] = [];
  if (c === startChapter || c === endChapter) { classes.push('is-start'); }
  else if (c > startChapter && c < endChapter) { classes.push('is-in-range'); }
  if (extending) {
    classes.push('is-dashed');
    if (c === startChapter) { classes.push('is-pending'); }
  }
  return classes;
};

const singleVerseClass = (v: number) => {
  const { startVerse, endVerse, versePending } = state.value;
  if (startVerse === null || endVerse === null) { return 'is-in-range'; }
  if (v < startVerse || v > endVerse) { return ''; }
  const classes = ['is-in-range'];
  if (v === startVerse) { classes.push('is-start'); }
  if (v === endVerse) { classes.push('is-end'); }
  if (versePending && v === startVerse) { classes.push('is-pending'); }
  return classes;
};

const startVerseClass = (v: number) => {
  const start = state.value.startVerse ?? 1;
  if (v === start) { return 'is-start'; }
  return v > start ? 'is-in-range' : '';
};

const endVerseClass = (v: number) => {
  const end = state.value.endVerse ?? verseCount(state.value.endChapter);
  if (v === end) { return 'is-end'; }
  return v < end ? 'is-in-range' : '';
};

// --- actions -------------------------------------------------------------

function apply(next: PassagePickerState) {
  state.value = next;
}

function onOpenBook(book: number) {
  apply(PassagePicker.openBook(state.value, book));
}

function onBack() {
  if (state.value.screen === 'books') {
    emit('cancel');
    return;
  }
  apply(PassagePicker.backToBooks(state.value));
}

function onWholeBook() {
  const next = PassagePicker.selectWholeBook(state.value);
  // A new passage commits straight away; an edit lets the reader confirm,
  // since the footer then shows what it replaces.
  if (!original.value) {
    const range = PassagePicker.toRange(next);
    if (range) {
      emit('commit', range);
      return;
    }
  }
  apply(next);
}

function commitRange(range: VerseRange) {
  if (original.value && PassagePicker.isSameRange(range, original.value)) {
    emit('cancel');
    return;
  }
  emit('commit', range);
}

function confirm() {
  if (current.value) { commitRange(current.value); }
}

function commitTyped() {
  if (typedRange.value) { commitRange(typedRange.value); }
}

function resetToInitial() {
  apply(PassagePicker.fromRange(original.value));
  nextTick(revealSelection);
}

function revealSelection() {
  if (state.value.screen !== 'passage') { return; }
  stripRef.value?.revealCell(state.value.startChapter);
  if (state.value.startVerse !== null && state.value.startVerse > 12) {
    verseGridRef.value?.revealCell(state.value.startVerse);
  }
}

// Keep the chosen chapter in view in the strip when the chapter changes.
watch(() => [state.value.screen, state.value.book, state.value.startChapter], () => {
  nextTick(() => {
    if (state.value.screen === 'passage') {
      stripRef.value?.revealCell(state.value.startChapter);
    }
  });
});

onMounted(() => {
  revealSelection();
  // Desktop readers can type a reference right away; on touch screens the
  // keyboard would pop up uninvited, so leave focus alone there.
  if (state.value.screen === 'books' && window.matchMedia?.('(pointer: fine)').matches) {
    typeInputRef.value?.focus({ preventScroll: true });
  }
});
</script>

<i18n lang="json">
{
  "en": {
    "back": "Back",
    "close": "Close",
    "choose_book": "Choose a passage",
    "change_book": "Change book",
    "books_subtitle": "Tap a book, or type a reference",
    "currently": "Currently {passage}",
    "type_placeholder": "Type e.g. {example}",
    "type_aria": "Type a passage",
    "no_match": "No matching passage",
    "add": "Add",
    "update": "Update",
    "done": "Done",
    "reset": "Reset",
    "remove": "Remove",
    "cancel": "Cancel",
    "whole_book": "Whole book",
    "whole_book_selected": "Whole book selected · tap a chapter to narrow it",
    "choose_chapter_hint": "Choose a chapter. Verses come next, already set to the whole chapter.",
    "pick_book": "Pick a book",
    "pick_chapter": "Pick a chapter",
    "chapter_count": "{n} chapter | {n} chapters",
    "verse_count": "{n} verse | {n} verses",
    "unchanged": "{meta} · unchanged",
    "was": "was {passage}",
    "chapter_n": "Chapter {n}",
    "chapters_n": "Chapters {from}–{to}",
    "tap_end_chapter": "Tap the end chapter",
    "through": "+ Through…",
    "whole_chapter_selected": "Whole chapter selected · tap a verse to narrow it",
    "verse_pending": "Tap another verse for a range",
    "reset_whole_chapter": "Reset to whole chapter",
    "whole_chapters_selected": "Whole chapters selected · tap to set a start or end verse",
    "change_verses": "Tap to change the start or end verse",
    "start_verse_in": "Start verse · chapter {n}",
    "end_verse_in": "End verse · chapter {n}"
  },
  "de": {
    "back": "Zurück",
    "close": "Schließen",
    "choose_book": "Abschnitt wählen",
    "change_book": "Buch ändern",
    "books_subtitle": "Tippe auf ein Buch oder gib eine Stelle ein",
    "currently": "Aktuell {passage}",
    "type_placeholder": "z.B. {example}",
    "type_aria": "Bibelstelle eingeben",
    "no_match": "Keine passende Stelle",
    "add": "Hinzufügen",
    "update": "Aktualisieren",
    "done": "Fertig",
    "reset": "Zurücksetzen",
    "remove": "Entfernen",
    "cancel": "Abbrechen",
    "whole_book": "Ganzes Buch",
    "whole_book_selected": "Ganzes Buch ausgewählt · tippe auf ein Kapitel, um einzugrenzen",
    "choose_chapter_hint": "Wähle ein Kapitel. Danach folgen die Verse, bereits auf das ganze Kapitel gesetzt.",
    "pick_book": "Wähle ein Buch",
    "pick_chapter": "Wähle ein Kapitel",
    "chapter_count": "{n} Kapitel | {n} Kapitel",
    "verse_count": "{n} Vers | {n} Verse",
    "unchanged": "{meta} · unverändert",
    "was": "vorher {passage}",
    "chapter_n": "Kapitel {n}",
    "chapters_n": "Kapitel {from}–{to}",
    "tap_end_chapter": "Tippe auf das letzte Kapitel",
    "through": "+ Bis…",
    "whole_chapter_selected": "Ganzes Kapitel ausgewählt · tippe auf einen Vers, um einzugrenzen",
    "verse_pending": "Tippe auf einen weiteren Vers für einen Bereich",
    "reset_whole_chapter": "Auf ganzes Kapitel zurücksetzen",
    "whole_chapters_selected": "Ganze Kapitel ausgewählt · tippe, um Anfangs- oder Endvers zu setzen",
    "change_verses": "Tippe, um Anfangs- oder Endvers zu ändern",
    "start_verse_in": "Anfangsvers · Kapitel {n}",
    "end_verse_in": "Endvers · Kapitel {n}"
  },
  "es": {
    "back": "Atrás",
    "close": "Cerrar",
    "choose_book": "Elegir un pasaje",
    "change_book": "Cambiar libro",
    "books_subtitle": "Toca un libro o escribe una referencia",
    "currently": "Actual: {passage}",
    "type_placeholder": "p. ej. {example}",
    "type_aria": "Escribe un pasaje",
    "no_match": "Ningún pasaje coincide",
    "add": "Añadir",
    "update": "Actualizar",
    "done": "Listo",
    "reset": "Restablecer",
    "remove": "Quitar",
    "cancel": "Cancelar",
    "whole_book": "Libro completo",
    "whole_book_selected": "Libro completo seleccionado · toca un capítulo para acotarlo",
    "choose_chapter_hint": "Elige un capítulo. Después vienen los versículos, ya con el capítulo completo.",
    "pick_book": "Elige un libro",
    "pick_chapter": "Elige un capítulo",
    "chapter_count": "{n} capítulo | {n} capítulos",
    "verse_count": "{n} versículo | {n} versículos",
    "unchanged": "{meta} · sin cambios",
    "was": "antes {passage}",
    "chapter_n": "Capítulo {n}",
    "chapters_n": "Capítulos {from}–{to}",
    "tap_end_chapter": "Toca el capítulo final",
    "through": "+ Hasta…",
    "whole_chapter_selected": "Capítulo completo seleccionado · toca un versículo para acotarlo",
    "verse_pending": "Toca otro versículo para un rango",
    "reset_whole_chapter": "Volver al capítulo completo",
    "whole_chapters_selected": "Capítulos completos seleccionados · toca para fijar el versículo inicial o final",
    "change_verses": "Toca para cambiar el versículo inicial o final",
    "start_verse_in": "Versículo inicial · capítulo {n}",
    "end_verse_in": "Versículo final · capítulo {n}"
  },
  "fr": {
    "back": "Retour",
    "close": "Fermer",
    "choose_book": "Choisir un passage",
    "change_book": "Changer de livre",
    "books_subtitle": "Touchez un livre ou saisissez une référence",
    "currently": "Actuellement {passage}",
    "type_placeholder": "p. ex. {example}",
    "type_aria": "Saisir un passage",
    "no_match": "Aucun passage correspondant",
    "add": "Ajouter",
    "update": "Mettre à jour",
    "done": "Terminé",
    "reset": "Réinitialiser",
    "remove": "Retirer",
    "cancel": "Annuler",
    "whole_book": "Livre entier",
    "whole_book_selected": "Livre entier sélectionné · touchez un chapitre pour préciser",
    "choose_chapter_hint": "Choisissez un chapitre. Les versets suivent, déjà réglés sur le chapitre entier.",
    "pick_book": "Choisissez un livre",
    "pick_chapter": "Choisissez un chapitre",
    "chapter_count": "{n} chapitre | {n} chapitres",
    "verse_count": "{n} verset | {n} versets",
    "unchanged": "{meta} · inchangé",
    "was": "avant {passage}",
    "chapter_n": "Chapitre {n}",
    "chapters_n": "Chapitres {from}–{to}",
    "tap_end_chapter": "Touchez le dernier chapitre",
    "through": "+ Jusqu’à…",
    "whole_chapter_selected": "Chapitre entier sélectionné · touchez un verset pour préciser",
    "verse_pending": "Touchez un autre verset pour une plage",
    "reset_whole_chapter": "Revenir au chapitre entier",
    "whole_chapters_selected": "Chapitres entiers sélectionnés · touchez pour choisir le verset de début ou de fin",
    "change_verses": "Touchez pour changer le verset de début ou de fin",
    "start_verse_in": "Verset de début · chapitre {n}",
    "end_verse_in": "Verset de fin · chapitre {n}"
  },
  "ko": {
    "back": "뒤로",
    "close": "닫기",
    "choose_book": "본문 선택",
    "change_book": "책 변경",
    "books_subtitle": "책을 누르거나 구절을 입력하세요",
    "currently": "현재 {passage}",
    "type_placeholder": "예: {example}",
    "type_aria": "본문 입력",
    "no_match": "일치하는 본문이 없습니다",
    "add": "추가",
    "update": "업데이트",
    "done": "완료",
    "reset": "되돌리기",
    "remove": "삭제",
    "cancel": "취소",
    "whole_book": "책 전체",
    "whole_book_selected": "책 전체 선택됨 · 장을 눌러 좁히세요",
    "choose_chapter_hint": "장을 선택하세요. 다음 화면의 절은 장 전체로 미리 선택됩니다.",
    "pick_book": "책을 선택하세요",
    "pick_chapter": "장을 선택하세요",
    "chapter_count": "{n}장",
    "verse_count": "{n}절",
    "unchanged": "{meta} · 변경 없음",
    "was": "이전 {passage}",
    "chapter_n": "{n}장",
    "chapters_n": "{from}–{to}장",
    "tap_end_chapter": "마지막 장을 누르세요",
    "through": "+ 범위…",
    "whole_chapter_selected": "장 전체 선택됨 · 절을 눌러 좁히세요",
    "verse_pending": "범위를 만들려면 다른 절을 누르세요",
    "reset_whole_chapter": "장 전체로 되돌리기",
    "whole_chapters_selected": "장 전체 선택됨 · 눌러서 시작 절이나 끝 절을 정하세요",
    "change_verses": "눌러서 시작 절이나 끝 절을 바꾸세요",
    "start_verse_in": "시작 절 · {n}장",
    "end_verse_in": "끝 절 · {n}장"
  },
  "pt": {
    "back": "Voltar",
    "close": "Fechar",
    "choose_book": "Escolher uma passagem",
    "change_book": "Mudar livro",
    "books_subtitle": "Toque em um livro ou digite uma referência",
    "currently": "Atual: {passage}",
    "type_placeholder": "ex. {example}",
    "type_aria": "Digite uma passagem",
    "no_match": "Nenhuma passagem corresponde",
    "add": "Adicionar",
    "update": "Atualizar",
    "done": "Pronto",
    "reset": "Redefinir",
    "remove": "Remover",
    "cancel": "Cancelar",
    "whole_book": "Livro inteiro",
    "whole_book_selected": "Livro inteiro selecionado · toque em um capítulo para restringir",
    "choose_chapter_hint": "Escolha um capítulo. Depois vêm os versículos, já definidos como o capítulo inteiro.",
    "pick_book": "Escolha um livro",
    "pick_chapter": "Escolha um capítulo",
    "chapter_count": "{n} capítulo | {n} capítulos",
    "verse_count": "{n} versículo | {n} versículos",
    "unchanged": "{meta} · sem alterações",
    "was": "antes {passage}",
    "chapter_n": "Capítulo {n}",
    "chapters_n": "Capítulos {from}–{to}",
    "tap_end_chapter": "Toque no capítulo final",
    "through": "+ Até…",
    "whole_chapter_selected": "Capítulo inteiro selecionado · toque em um versículo para restringir",
    "verse_pending": "Toque em outro versículo para um intervalo",
    "reset_whole_chapter": "Voltar ao capítulo inteiro",
    "whole_chapters_selected": "Capítulos inteiros selecionados · toque para definir o versículo inicial ou final",
    "change_verses": "Toque para mudar o versículo inicial ou final",
    "start_verse_in": "Versículo inicial · capítulo {n}",
    "end_verse_in": "Versículo final · capítulo {n}"
  },
  "uk": {
    "back": "Назад",
    "close": "Закрити",
    "choose_book": "Виберіть уривок",
    "change_book": "Змінити книгу",
    "books_subtitle": "Торкніться книги або введіть посилання",
    "currently": "Зараз {passage}",
    "type_placeholder": "напр. {example}",
    "type_aria": "Введіть уривок",
    "no_match": "Немає відповідного уривка",
    "add": "Додати",
    "update": "Оновити",
    "done": "Готово",
    "reset": "Скинути",
    "remove": "Видалити",
    "cancel": "Скасувати",
    "whole_book": "Уся книга",
    "whole_book_selected": "Вибрано всю книгу · торкніться розділу, щоб звузити",
    "choose_chapter_hint": "Виберіть розділ. Далі вірші, уже вибрані на весь розділ.",
    "pick_book": "Виберіть книгу",
    "pick_chapter": "Виберіть розділ",
    "chapter_count": "{n} розділ | {n} розділи | {n} розділів",
    "verse_count": "{n} вірш | {n} вірші | {n} віршів",
    "unchanged": "{meta} · без змін",
    "was": "було {passage}",
    "chapter_n": "Розділ {n}",
    "chapters_n": "Розділи {from}–{to}",
    "tap_end_chapter": "Торкніться останнього розділу",
    "through": "+ До…",
    "whole_chapter_selected": "Вибрано весь розділ · торкніться вірша, щоб звузити",
    "verse_pending": "Торкніться ще одного вірша для діапазону",
    "reset_whole_chapter": "Повернути весь розділ",
    "whole_chapters_selected": "Вибрано цілі розділи · торкніться, щоб задати початковий або кінцевий вірш",
    "change_verses": "Торкніться, щоб змінити початковий або кінцевий вірш",
    "start_verse_in": "Початковий вірш · розділ {n}",
    "end_verse_in": "Кінцевий вірш · розділ {n}"
  }
}
</i18n>

<style scoped>
.passage-picker {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* The modal body scrolls; the header (with the chapter strip) and the footer
   stay pinned. The negative margins pull each one over the body's padding so
   nothing peeks out behind it while scrolling. */
.passage-picker__top {
  position: sticky;
  top: calc(-1 * var(--mbl-space-lg));
  z-index: 1;
  margin-top: calc(-1 * var(--mbl-space-lg));
  padding-top: var(--mbl-space-lg);
  background: var(--mbl-bg);
}

.passage-picker__head {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  padding-bottom: var(--mbl-space-sm);
  border-bottom: 1px solid var(--mbl-border);
}

.passage-picker__back {
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  border: 0;
  border-radius: var(--mbl-radius-lg);
  background: none;
  color: var(--mbl-text-strong);
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
}

.passage-picker__back:hover {
  background: var(--mbl-bg-hover-light);
}

.passage-picker__title {
  flex: 1;
  min-width: 0;
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--mbl-text-strong);
}

.passage-picker__title small {
  display: block;
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--mbl-text-muted);
}

.passage-picker__pill {
  flex: none;
  padding: 0.4em 0.85em;
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-bg);
  color: var(--mbl-text-strong);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.passage-picker__pill:hover {
  border-color: var(--mbl-range-border);
}

.passage-picker__pill.is-on {
  background: var(--mbl-range-end-bg);
  border-color: var(--mbl-range-end-bg);
  color: var(--mbl-range-end-fg);
}

.passage-picker__body {
  padding-top: var(--mbl-space-sm);
}

.passage-picker__type {
  display: flex;
  gap: var(--mbl-space-xs);
}

.passage-picker__type .mbl-input {
  flex: 1;
  min-width: 0;
}

.passage-picker__type-preview {
  min-height: 1.25rem;
  margin: var(--mbl-space-2xs) var(--mbl-space-3xs) var(--mbl-space-sm);
  font-size: 0.8125rem;
  color: var(--mbl-text-muted);
}

.passage-picker__hint {
  margin: 0 var(--mbl-space-3xs) var(--mbl-space-xs);
  font-size: 0.8125rem;
  color: var(--mbl-text-muted);
}

.passage-picker__link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--mbl-link);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.passage-picker__link:hover {
  text-decoration: underline;
}

.passage-picker__section {
  margin: var(--mbl-space-sm) var(--mbl-space-3xs) var(--mbl-space-xs);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--mbl-text-muted);
}

.passage-picker__strip {
  padding-top: var(--mbl-space-sm);
  border-bottom: 1px solid var(--mbl-border);
}

.passage-picker__strip-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-xs);
  margin: 0 var(--mbl-space-3xs) var(--mbl-space-xs);
  font-size: 0.875rem;
  color: var(--mbl-text-muted);
}

.passage-picker__strip-row strong {
  color: var(--mbl-text-strong);
}

.passage-picker__foot {
  position: sticky;
  bottom: calc(-1 * var(--mbl-space-lg));
  z-index: 1;
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  margin: var(--mbl-space-md) 0 calc(-1 * var(--mbl-space-lg));
  padding: var(--mbl-space-sm) 0 var(--mbl-space-lg);
  border-top: 1px solid var(--mbl-border);
  background: var(--mbl-bg);
}

.passage-picker__summary {
  flex: 1;
  min-width: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.2;
  color: var(--mbl-text-strong);
}

.passage-picker__summary small {
  display: block;
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--mbl-text-muted);
}
</style>
