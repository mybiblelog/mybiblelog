<template>
  <div
    class="reader-note-card"
    :class="{ 'reader-note-card--active': active }"
    data-testid="reader-note-card"
  >
    <button
      type="button"
      class="reader-note-card__body"
      :aria-pressed="active ? 'true' : 'false'"
      @click="emit('focus')"
    >
      <span class="reader-note-card__passages">{{ passagesLabel }}</span>
      <span class="reader-note-card__content">{{ note.content }}</span>
    </button>
    <div class="reader-note-card__footer">
      <passage-note-tag-pill v-for="tag in resolvedTags" :key="tag.id" :tag="tag" />
      <button type="button" class="reader-note-card__edit mbl-button mbl-button--sm mbl-button--text" @click="emit('edit')">
        {{ t('edit') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bible, type PassageNote } from '@mybiblelog/shared';
import PassageNoteTagPill from '~/components/notes/PassageNoteTagPill.vue';

const props = defineProps<{ note: PassageNote; active?: boolean }>();
const emit = defineEmits<{ focus: []; edit: [] }>();

const { t, locale } = useI18n();

const passagesLabel = computed(() => props.note.passages
  .map(p => Bible.displayVerseRange(p.startVerseId, p.endVerseId, locale.value))
  .join(' · '));

const resolvedTags = useResolvedPassageNoteTags(() => props.note.tags, {
  placeholderLabel: () => '…',
});
</script>

<style scoped>
.reader-note-card {
  border: 1px solid var(--mbl-border-soft);
  border-radius: var(--mbl-radius-xl);
  background: var(--mbl-bg-elevated);
}

.reader-note-card--active {
  border-color: var(--mbl-warning);
  background: var(--mbl-scripture-highlight);
}

.reader-note-card__body {
  display: block;
  width: 100%;
  padding: var(--mbl-space-sm) var(--mbl-space-md) var(--mbl-space-2xs);
  border: 0;
  background: none;
  color: var(--mbl-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.reader-note-card__passages {
  display: block;
  font-weight: 700;
  color: var(--mbl-link);
}

.reader-note-card__content {
  display: block;
  margin-top: var(--mbl-space-2xs);
  white-space: pre-line;
  overflow-wrap: break-word;
}

.reader-note-card__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mbl-space-2xs);
  padding: 0 var(--mbl-space-sm) var(--mbl-space-xs) var(--mbl-space-md);
}

.reader-note-card__edit {
  margin-left: auto;
}
</style>

<i18n lang="json">
{
  "en": { "edit": "Edit" },
  "de": { "edit": "Bearbeiten" },
  "es": { "edit": "Editar" },
  "fr": { "edit": "Modifier" },
  "ko": { "edit": "편집" },
  "pt": { "edit": "Editar" },
  "uk": { "edit": "Редагувати" }
}
</i18n>
