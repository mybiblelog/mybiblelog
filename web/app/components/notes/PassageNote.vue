<template>
  <div class="passage-note mbl-card mbl-card--list-item" data-testid="passage-note">
    <div class="passage-note--passages" data-testid="passage-note-passages">
      <ul>
        <li v-for="(passage, index) in note.passages" :key="`${passage.startVerseId}-${passage.endVerseId}`">
          <a :href="readerPath(passage)" data-testid="passage-note-passage-link" @click.prevent="openPreview(index)">
            <strong>{{ displayRange(passage.startVerseId, passage.endVerseId) }}</strong>
          </a>
        </li>
      </ul>
    </div>
    <div class="passage-note--created-date">
      <span class="mbl-text-muted mbl-text-small" :title="noteCreatedAtDisplayTime">{{ timeSince(note.createdAt) }}</span>
    </div>
    <div class="passage-note--content" data-testid="passage-note-content">
      <template v-for="(segment, index) in contentSegments" :key="index">
        <a v-if="segment.type === 'link'" :href="segment.url" target="_blank" rel="noopener noreferrer">{{ segment.text }}</a>
        <!-- Single-line so no whitespace is inserted around the text (content is white-space: pre-line) -->
        <!-- eslint-disable-next-line vue/singleline-html-element-content-newline -->
        <template v-else>{{ segment.text }}</template>
      </template>
    </div>
    <div class="passage-note--tags" data-testid="passage-note-tags">
      <passage-note-tag-pill v-for="tag in resolvedTags" :key="tag.id" :tag="tag" />
    </div>
    <div class="passage-note--controls">
      <div class="mbl-button-group mbl-button-group--end">
        <button
          v-for="(action, index) in actions"
          :key="index"
          class="mbl-button mbl-button--sm"
          @click="action.callback()"
        >
          {{ action.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bible, displayTimeSince, linkifyText } from '@mybiblelog/shared';
import PassageNoteTagPill from '~/components/notes/PassageNoteTagPill.vue';
import { usePassagePreviewStore } from '~/stores/passage-preview';

const props = defineProps<{
  note: {
    id: string;
    passages?: Array<{ startVerseId: number; endVerseId: number }>;
    tags?: Array<string>;
    content?: string;
    createdAt?: string;
  };
  actions?: Array<{ label: string; callback: () => void }>;
}>();

const { locale } = useI18n();
const localePath = useLocalePath();

const contentSegments = computed(() => linkifyText(props.note.content ?? ''));

function displayRange(startVerseId: number, endVerseId: number) {
  return Bible.displayVerseRange(startVerseId, endVerseId, locale.value);
}

// The link's own target is the chapter in the reader, for opening it in a new
// tab; a plain click shows the note's passages in a dialog instead.
function readerPath(passage: { startVerseId: number }) {
  const { book, chapter } = Bible.parseVerseId(passage.startVerseId);
  return localePath({ name: 'read-book-chapter', params: { book, chapter } });
}

function openPreview(passageIndex: number) {
  usePassagePreviewStore().openNote({
    id: props.note.id,
    content: props.note.content ?? '',
    passages: props.note.passages ?? [],
    tags: props.note.tags ?? [],
  }, passageIndex);
}

function timeSince(date?: string) {
  if (!date) { return ''; }
  return displayTimeSince(date, locale.value);
}

const noteCreatedAtDisplayTime = computed(() => {
  return props.note.createdAt ? new Date(props.note.createdAt).toLocaleString(locale.value) : '';
});

const resolvedTags = useResolvedPassageNoteTags(() => props.note.tags ?? [], {
  placeholderLabel: () => '…',
});
</script>

<style scoped>
.passage-note {
  margin: var(--mbl-space-md) 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(4, auto);
}
.passage-note--passages { grid-area: 1 / 1 / 2 / 3; }
.passage-note--created-date { grid-area: 1 / 2 / 2 / 3; text-align: right; cursor: default; }
.passage-note--created-date > span { border-bottom: 1px dotted var(--mbl-border-strong); }

.passage-note--content {
  overflow-wrap: break-word;
  white-space: pre-line;
  margin: var(--mbl-space-xs) 0;
  grid-area: 2 / 1 / 3 / 3;
}
.passage-note--tags { display: flex; flex-direction: column; align-items: flex-start; grid-area: 3 / 1 / 4 / 2; }
.passage-note--controls { display: flex; flex-direction: column-reverse; grid-area: 3 / 2 / 4 / 3; }
</style>
