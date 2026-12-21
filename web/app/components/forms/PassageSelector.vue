<template>
  <div>
    <div class="passage-selector">
      <div class="part" data-testid="passage-selector-book" @click="openSelectBook">
        <template v-if="!selected.book">
          {{ tb('select_book') }}
        </template>
        <template v-if="selected.book">
          {{ bookName }}
        </template>
      </div>
      <template v-if="selected.book">
        <div class="part" data-testid="passage-selector-start-chapter" @click="openSelectChapters">
          <template v-if="!selected.startChapter">
            *
          </template>
          <template v-if="selected.startChapter">
            {{ selected.startChapter }}
          </template>
        </div>
        <template v-if="selected.startChapter">
          :
          <div
            class="part"
            data-testid="passage-selector-start-verse"
            @click="selected.endChapter === selected.startChapter ? openSelectVerses() : openSelectStartVerse()"
          >
            <template v-if="!selected.startVerse">
              *
            </template>
            <template v-if="selected.startVerse">
              {{ selected.startVerse }}
            </template>
          </div>
          <template v-if="selected.endChapter === selected.startChapter && selected.startVerse && selected.endVerse !== selected.startVerse">
            -
            <div class="part" data-testid="passage-selector-end-verse" @click="openSelectEndVerse">
              <template v-if="!selected.endVerse">
                *
              </template>
              <template v-if="selected.endVerse">
                {{ selected.endVerse }}
              </template>
            </div>
          </template>
        </template>
        <template v-if="selected.endChapter && selected.endChapter !== selected.startChapter">
          -
          <div class="part" data-testid="passage-selector-end-chapter" @click="openSelectEndChapter">
            {{ selected.endChapter }}
          </div>:
          <div class="part" data-testid="passage-selector-end-verse" @click="openSelectEndVerse">
            <template v-if="!selected.endVerse">
              *
            </template>
            <template v-if="selected.endVerse">
              {{ selected.endVerse }}
            </template>
          </div>
        </template>
      </template>
    </div>

    <app-modal :open="!!selectionTarget" :title="modalTitle" @close="endSelection">
      <template #content>
        <template v-if="selectionTarget === SELECTION.BOOK">
          <div class="book-selector-controls">
            <div class="button-group">
              <button
                type="button"
                class="button-group--button button-group--button-left"
                data-testid="passage-selector-testament-old"
                :class="{ active: selectedTestament === 'old' }"
                @click="selectedTestament = 'old'"
              >
                {{ tb('old_testament') }}
              </button>
              <button
                type="button"
                class="button-group--button button-group--button-right"
                data-testid="passage-selector-testament-new"
                :class="{ active: selectedTestament === 'new' }"
                @click="selectedTestament = 'new'"
              >
                {{ tb('new_testament') }}
              </button>
            </div>
            <div class="button-group">
              <button
                type="button"
                class="button-group--button button-group--button-left"
                data-testid="passage-selector-sort-numerical"
                :class="{ active: bookSortOrder === 'numerical' }"
                @click="bookSortOrder = 'numerical'"
              >
                123
              </button>
              <button
                type="button"
                class="button-group--button button-group--button-right"
                data-testid="passage-selector-sort-alphabetical"
                :class="{ active: bookSortOrder === 'alphabetical' }"
                @click="bookSortOrder = 'alphabetical'"
              >
                ABC
              </button>
            </div>
          </div>
          <grid-selector :options="filteredBookOptions" :columns="2" @selection="selectBook" />
        </template>

        <template v-if="selectionTarget === SELECTION.CHAPTERS">
          <div class="selector-note">
            {{ t('select_chapters_note') }}
          </div>
          <tap-range-selector :min="startChapters[0]!" :max="startChapters[startChapters.length - 1]!" :columns="8" @selection="selectChapters" />
        </template>

        <tap-range-selector
          v-if="selectionTarget === SELECTION.END_CHAPTER"
          :min="endChapters[0]!"
          :max="endChapters[endChapters.length - 1]!"
          :multi="false"
          :columns="8"
          @selection="selectEndChapter"
        />

        <template v-if="selectionTarget === SELECTION.VERSES">
          <div class="selector-note">
            {{ t('select_verses_note') }}
          </div>
          <tap-range-selector :min="startVerses[0]!" :max="startVerses[startVerses.length - 1]!" :columns="8" @selection="selectVerses" />
        </template>

        <tap-range-selector
          v-if="selectionTarget === SELECTION.START_VERSE"
          :min="startVerses[0]!"
          :max="startVerses[startVerses.length - 1]!"
          :multi="false"
          :columns="8"
          @selection="selectStartVerse"
        />

        <tap-range-selector
          v-if="selectionTarget === SELECTION.END_VERSE"
          :min="endVerses[0]!"
          :max="endVerses[endVerses.length - 1]!"
          :multi="false"
          :columns="8"
          @selection="selectEndVerse"
        />
      </template>
    </app-modal>
  </div>
</template>

<script setup lang="ts">
import {
  Bible,
  PassageSelection,
  filterAndSortBookOptions,
  getBookOptions,
} from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import GridSelector from '~/components/forms/GridSelector.vue';
import TapRangeSelector from '~/components/forms/TapRangeSelector.vue';
import { useUserSettingsStore } from '~/stores/user-settings';

// Seed the selector either empty or from an existing verse range.
type PassageSeed = { empty: true } | { empty?: false; startVerseId: number; endVerseId: number };

const props = withDefaults(defineProps<{
  populateWith?: PassageSeed;
  // When true the modal chains directly to the next step (book → chapters →
  // start/end verse) instead of closing after each selection. Used when the
  // selector is driven purely through its modal (e.g. the hidden picker inside
  // VerseInput) and its inline "part" chips are not visible to continue the flow.
  autoAdvance?: boolean;
}>(), {
  populateWith: () => ({ empty: true }),
  autoAdvance: false,
});

const emit = defineEmits<{ change: [value: { startVerseId: number; endVerseId: number }] }>();

const { t, locale } = useTranslation('bible', { keyPrefix: 'passageSelector' });
const { t: tb } = useTranslation('bible');

const SELECTION = {
  BOOK: 'BOOK',
  CHAPTERS: 'CHAPTERS',
  END_CHAPTER: 'END_CHAPTER',
  VERSES: 'VERSES',
  START_VERSE: 'START_VERSE',
  END_VERSE: 'END_VERSE',
} as const;

type SelectionTarget = typeof SELECTION[keyof typeof SELECTION] | null;

// Selection state owned by the framework-agnostic passage-selection machine.
const selected = ref(PassageSelection.emptyPassageSelection());

const selectionTarget = ref<SelectionTarget>(null);

// Option lists derived from the machine for each selection step.
const startChapters = ref<number[]>([]);
const startVerses = ref<number[]>([]);
const endChapters = ref<number[]>([]);
const endVerses = ref<number[]>([]);

const selectedTestament = ref<'old' | 'new'>('old');
const bookSortOrder = ref<'numerical' | 'alphabetical'>('numerical');

const bookName = computed(() => Bible.getBookName(selected.value.book, locale.value));

const modalTitle = computed(() => {
  switch (selectionTarget.value) {
  case SELECTION.BOOK: return tb('select_book');
  case SELECTION.CHAPTERS: return t('select_chapters');
  case SELECTION.END_CHAPTER: return t('select_end_chapter');
  case SELECTION.VERSES: return t('select_verses');
  case SELECTION.START_VERSE: return t('select_start_verse');
  case SELECTION.END_VERSE: return t('select_end_verse');
  default: return '';
  }
});

const includeDeuterocanonical = computed(() => useUserSettingsStore().settings.includeDeuterocanonical);

const filteredBookOptions = computed(() => filterAndSortBookOptions(
  getBookOptions(locale.value, includeDeuterocanonical.value), {
    testament: selectedTestament.value,
    sortOrder: bookSortOrder.value,
    locale: locale.value,
  }));

function applyOptions(options: PassageSelection.PassageSelectionOptions) {
  startChapters.value = options.startChapters;
  startVerses.value = options.startVerses;
  endChapters.value = options.endChapters;
  endVerses.value = options.endVerses;
}

// Applies a passage-selection result: adopt the new state, refresh the derived
// option lists, and emit the resulting range to the parent.
function applyResult(
  result: PassageSelection.PassageSelectionResult,
  { emit: doEmit = true }: { emit?: boolean } = {},
) {
  selected.value = result.state;
  applyOptions(result.options);
  if (doEmit && result.range) {
    emit('change', result.range);
  }
}

function openSelectBook() { selectionTarget.value = SELECTION.BOOK; }
function openSelectChapters() { selectionTarget.value = SELECTION.CHAPTERS; }
function openSelectEndChapter() { selectionTarget.value = SELECTION.END_CHAPTER; }
function openSelectVerses() { selectionTarget.value = SELECTION.VERSES; }
function openSelectStartVerse() { selectionTarget.value = SELECTION.START_VERSE; }
function openSelectEndVerse() { selectionTarget.value = SELECTION.END_VERSE; }
function endSelection() { selectionTarget.value = null; }

// Determines the next selection step when auto-advancing, following the same
// book → chapters → verse(s) cascade the inline chips expose. Returns null once
// the passage is fully resolved so the modal can close.
function nextAutoStep(state: PassageSelection.PassageSelectionState): SelectionTarget {
  if (!state.book) { return SELECTION.BOOK; }
  if (!state.startChapter) { return SELECTION.CHAPTERS; }
  if (state.startChapter === state.endChapter) {
    return state.startVerse && state.endVerse ? null : SELECTION.VERSES;
  }
  if (!state.startVerse) { return SELECTION.START_VERSE; }
  if (!state.endVerse) { return SELECTION.END_VERSE; }
  return null;
}

// Applies a selection result and either chains to the next step (auto-advance)
// or closes the modal so the inline chips drive the remaining steps.
function advanceAfter(result: PassageSelection.PassageSelectionResult) {
  applyResult(result);
  selectionTarget.value = props.autoAdvance ? nextAutoStep(result.state) : null;
}

function selectBook(bookIndex: number) {
  advanceAfter(PassageSelection.selectBook(bookIndex));
}

function selectChapters({ from, to }: { from: number; to: number }) {
  advanceAfter(PassageSelection.selectChapters(selected.value, { from, to }));
}

function selectEndChapter({ from, to }: { from: number; to: number }) {
  advanceAfter(PassageSelection.selectEndChapter(selected.value, to || from));
}

function selectVerses({ from, to }: { from: number; to: number }) {
  advanceAfter(PassageSelection.selectVerses(selected.value, { from, to }));
}

function selectStartVerse({ from, to }: { from: number; to: number }) {
  advanceAfter(PassageSelection.selectStartVerse(selected.value, from || to));
}

function selectEndVerse({ from, to }: { from: number; to: number }) {
  advanceAfter(PassageSelection.selectEndVerse(selected.value, to || from));
}

defineExpose({ openSelectBook });

onMounted(() => {
  if (!props.populateWith.empty) {
    const { startVerseId, endVerseId } = props.populateWith;
    // Hydrate from the existing range without emitting a change.
    const { state, options } = PassageSelection.passageSelectionFromRange({ startVerseId, endVerseId });
    selected.value = state;
    applyOptions(options);
  }
});
</script>

<style scoped>
.selector-note {
  background: var(--mbl-bg-hover-light);
  padding: 0.2em 0.5em;
  border-radius: var(--mbl-radius-sm);
  margin-bottom: 0.5em;
  margin-top: -0.5em;
}

.passage-selector {
  display: flex;
  align-items: center;
}

.passage-selector .part {
  display: inline;
  background: var(--mbl-border-strong);
  padding: var(--mbl-space-xs) var(--mbl-space-sm);
  margin: 0 var(--mbl-space-2xs);
  border-radius: var(--mbl-radius-sm);
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.2s ease-out, background-color 0.2s ease-out;
}

.passage-selector .part:hover {
  color: var(--mbl-on-accent);
  background: var(--mbl-link-bright);
}

.passage-selector .part:first-child { margin-left: 0; }
.passage-selector .part:last-child { margin-right: 0; }

.book-selector-controls {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-md);
  justify-content: space-between;
}

.button-group { display: flex; }

.button-group--button {
  padding: var(--mbl-space-xs) var(--mbl-space-md);
  border: 1px solid var(--mbl-border-strong);
  background: var(--mbl-bg);
  cursor: pointer;
  transition: 0.2s;
  font-size: 0.9rem;
  white-space: nowrap;
}

.button-group--button:hover {
  border-color: var(--mbl-link-bright);
  background: var(--mbl-message-info-bg);
}

.button-group--button.active {
  background: var(--mbl-link-bright);
  color: var(--mbl-on-accent);
  border-color: var(--mbl-link-bright);
}

.button-group--button.button-group--button-left {
  border-top-left-radius: var(--mbl-radius-md);
  border-bottom-left-radius: var(--mbl-radius-md);
  border-right: none;
}

.button-group--button.button-group--button-right {
  border-left: none;
  border-top-right-radius: var(--mbl-radius-md);
  border-bottom-right-radius: var(--mbl-radius-md);
}
</style>
