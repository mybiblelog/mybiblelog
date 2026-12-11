<template>
  <div class="content-column">
    <!-- PROTOTYPE D — merge at the book page: chapters check off on tap; ⋯ opens the old action sheet. -->
    <header class="proto-d-header">
      <NuxtLink class="mbl-button mbl-button--sm" :to="localePath('books')"><caret-left-icon /></NuxtLink>
      <h2 class="mbl-title proto-d-header__title">{{ book?.bookName }}</h2>
      <span class="proto-d-header__fraction">{{ book?.chaptersRead }} / {{ book?.totalChapters }} chapters</span>
    </header>
    <div v-if="book" class="proto-plaque" data-testid="proto-plaque">
      <p><span>{{ book.versePercentage }}%</span></p>
      <segment-bar :thick="true" :segments="checklist.bookSegments(bookIndex)" />
    </div>
    <p class="proto-d-hint">Tap a chapter to check it off for today. Use ⋯ for notes, log and Bible links.</p>
    <div v-if="book" class="proto-d-grid">
      <div
        v-for="chapter in book.chapters"
        :key="chapter.chapterIndex"
        class="proto-d-chapter"
        data-testid="chapter-card"
        :data-chapter="chapter.chapterIndex"
        :data-complete="chapter.complete || undefined"
      >
        <button type="button" class="proto-d-chapter__toggle" @click="checklist.toggleChapter(bookIndex, chapter.chapterIndex)">
          <span class="proto-d-chapter__number">{{ chapter.chapterIndex }}</span>
          <span class="proto-d-chapter__check">
            <checkmark-icon
              width="100%"
              height="100%"
              :stroke="chapter.complete ? 'var(--mbl-success-bright)' : 'var(--mbl-border)'"
              :draw="checklist.celebratingChapters.value.has(`${bookIndex}.${chapter.chapterIndex}`)"
            />
            <particle-burst
              v-if="checklist.celebratingChapters.value.has(`${bookIndex}.${chapter.chapterIndex}`)"
              :count="8" :min-distance="20" :max-distance="40" :min-size="5" :max-size="12"
              :end-scale="0.9" :delay-ms="400" :duration-ms="700"
              color="var(--mbl-success-bright)" alt-color="var(--mbl-success)"
            />
          </span>
          <segment-bar :segments="checklist.chapterSegments(bookIndex, chapter.chapterIndex)" />
        </button>
        <button type="button" class="proto-d-chapter__more" aria-label="More" @click="openSheet(chapter.chapterIndex)">⋯</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import SegmentBar from '~/components/bible/SegmentBar.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import ParticleBurst from '~/components/ui/ParticleBurst.vue';
import { useActionSheetStore } from '~/stores/action-sheet';
import { useAppInitStore } from '~/stores/app-init';
import '~/components/prototypes/prototype.css';

definePageMeta({ middleware: ['auth'] });
useHead({ title: 'Prototype D — Checklist on book page' });

const localePath = useLocalePath();
const route = useRoute();
const { locale } = useI18n();
const checklist = useChapterChecklist();
const { openChapterInBible } = useOpenInBible();

const bookIndex = computed(() => Number(route.query.book) || 1);
const book = computed(() => checklist.books.value.find(b => b.bookIndex === bookIndex.value));

function openSheet(chapterIndex: number) {
  useActionSheetStore().openSheet({
    title: `${Bible.getBookName(bookIndex.value, locale.value)} ${chapterIndex}`,
    actions: [
      { label: 'Open Bible', callback: () => openChapterInBible(bookIndex.value, chapterIndex) },
      { label: 'Take Note', callback: () => {} },
      { label: 'View Notes', callback: () => {} },
      { label: 'View Reading Log', callback: () => {} },
    ],
  });
}

onMounted(() => useAppInitStore().loadUserData());
</script>

<style scoped>
.proto-d-header { display: flex; align-items: center; gap: var(--mbl-space-sm); margin-bottom: var(--mbl-space-md); }
.proto-d-header__title { flex: 1; margin: 0; }
.proto-d-header__fraction { font-size: 0.8rem; font-weight: bold; color: var(--mbl-text-subtle); }
.proto-d-hint { font-size: 0.8rem; color: var(--mbl-text-subtle); margin-bottom: var(--mbl-space-sm); }
.proto-d-grid { display: grid; gap: var(--mbl-space-sm); grid-template-columns: repeat(4, 1fr); }

@media (min-width: 500px) { .proto-d-grid { grid-template-columns: repeat(5, 1fr); } }

@mixin mbl-tablet { .proto-d-grid { grid-template-columns: repeat(6, 1fr); } }

.proto-d-chapter {
  position: relative;
  background: var(--mbl-bg-elevated);
  border-radius: var(--mbl-radius-lg);
  box-shadow: var(--mbl-shadow-card);
}
.proto-d-chapter[data-complete] { box-shadow: 0 0 0 2px var(--mbl-success-bright), var(--mbl-shadow-card); }
.proto-d-chapter__toggle {
  display: block;
  width: 100%;
  padding: var(--mbl-space-xs);
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-align: left;
}
.proto-d-chapter__number { font-weight: bold; font-size: 1.1rem; }
.proto-d-chapter__check { position: relative; display: block; width: 60%; margin: 0 auto var(--mbl-space-2xs); }
.proto-d-chapter__more {
  position: absolute;
  top: 0;
  right: 0;
  padding: var(--mbl-space-2xs) var(--mbl-space-xs);
  border: none;
  background: transparent;
  color: var(--mbl-text-subtle);
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
}
</style>
