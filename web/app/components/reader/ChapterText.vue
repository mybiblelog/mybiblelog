<template>
  <div class="chapter-text" data-testid="chapter-text">
    <template v-for="(section, sectionIndex) in sections" :key="sectionIndex">
      <h3 v-if="section.heading" class="chapter-text__heading">
        {{ section.heading }}
      </h3>
      <p v-else-if="showChapterBreaks && sectionIndex > 0 && section.chapter !== sections[sectionIndex - 1]!.chapter" class="chapter-text__heading">
        {{ t('chapter', { chapter: section.chapter }) }}
      </p>
      <p class="chapter-text__paragraph">
        <template v-for="verse in section.verses" :key="`${verse.chapter}:${verse.number}`">
          <a
            v-if="interactive"
            href="#"
            role="button"
            class="chapter-text__verse"
            :class="verseClasses(verse)"
            :aria-pressed="isSelected(verse) ? 'true' : 'false'"
            :data-verse="verse.number"
            @click.prevent="emit('tapVerse', verse.number)"
          ><sup class="chapter-text__number">{{ verse.number }}</sup><span
            v-for="(run, runIndex) in verse.runs"
            :key="runIndex"
            :class="{ 'chapter-text__jesus': run.wordsOfJesus }"
          >{{ run.text }}</span></a>
          <span
            v-else
            class="chapter-text__verse"
            :class="verseClasses(verse)"
            :data-verse="verse.number"
          ><sup class="chapter-text__number">{{ verse.number }}</sup><span
            v-for="(run, runIndex) in verse.runs"
            :key="runIndex"
            :class="{ 'chapter-text__jesus': run.wordsOfJesus }"
          >{{ run.text }}</span></span>{{ ' ' }}
        </template>
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ReaderSection, ReaderVerse, VerseSpan } from '@mybiblelog/shared';

const props = withDefaults(defineProps<{
  sections: ReaderSection[];
  /** Verses the reader can tap to select. Off, the text is display-only. */
  interactive?: boolean;
  selection?: VerseSpan | null;
  /** Verses some note covers; their numbers are marked. */
  notedVerses?: ReadonlySet<number>;
  /** Verses to highlight, e.g. the note the reader picked. */
  highlight?: VerseSpan | null;
  /** Label chapter changes, for passages that span chapters. */
  showChapterBreaks?: boolean;
}>(), {
  interactive: false,
  selection: null,
  notedVerses: () => new Set<number>(),
  highlight: null,
  showChapterBreaks: false,
});

const emit = defineEmits<{ tapVerse: [verse: number] }>();

const { t } = useI18n();

const inSpan = (span: VerseSpan | null, verse: ReaderVerse) =>
  span !== null && verse.number >= span[0] && verse.number <= span[1];

const isSelected = (verse: ReaderVerse) => inSpan(props.selection, verse);

function verseClasses(verse: ReaderVerse) {
  return {
    'chapter-text__verse--selected': isSelected(verse),
    'chapter-text__verse--highlighted': !isSelected(verse) && inSpan(props.highlight, verse),
    'chapter-text__verse--noted': props.notedVerses.has(verse.number),
  };
}
</script>

<style scoped>
.chapter-text {
  font-family: Georgia, "Times New Roman", serif;
  font-size: 1.15rem;
  line-height: 1.8;
  color: var(--mbl-text-body);
}

.chapter-text__heading {
  margin: var(--mbl-space-lg) 0 var(--mbl-space-2xs);
  font-family: BlinkMacSystemFont, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 1rem;
  font-weight: 700;
  color: var(--mbl-text-strong);
}

.chapter-text__heading:first-child {
  margin-top: 0;
}

.chapter-text__paragraph {
  margin: 0 0 var(--mbl-space-sm);
}

.chapter-text__verse {
  color: inherit;
  text-decoration: none;
  border-radius: var(--mbl-radius-xs);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}

a.chapter-text__verse:hover {
  background: var(--mbl-bg-hover-light);
}

.chapter-text__verse--selected,
a.chapter-text__verse--selected:hover {
  background: var(--mbl-secondary-soft-20);
  text-decoration: underline;
  text-decoration-color: var(--mbl-link);
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}

.chapter-text__verse--highlighted {
  background: var(--mbl-scripture-highlight);
}

.chapter-text__number {
  margin-right: var(--mbl-space-3xs);
  font-family: BlinkMacSystemFont, -apple-system, "Segoe UI", Roboto, sans-serif;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--mbl-text-muted);
}

.chapter-text__verse--noted .chapter-text__number {
  color: var(--mbl-link);
  text-decoration: underline;
}

.chapter-text__jesus {
  color: var(--mbl-scripture-words-of-jesus);
}
</style>

<i18n lang="json">
{
  "en": { "chapter": "Chapter {chapter}" },
  "de": { "chapter": "Kapitel {chapter}" },
  "es": { "chapter": "Capítulo {chapter}" },
  "fr": { "chapter": "Chapitre {chapter}" },
  "ko": { "chapter": "{chapter}장" },
  "pt": { "chapter": "Capítulo {chapter}" },
  "uk": { "chapter": "Розділ {chapter}" }
}
</i18n>
