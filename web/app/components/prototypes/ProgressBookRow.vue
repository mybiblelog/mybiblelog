<template>
  <span class="proto-row">
    <!-- PROTOTYPE ONLY: the Bible Books card's content (star, name, notes, %, segment bar). -->
    <span class="proto-row__icon">
      <star-icon :fill="book.versePercentage === 100 ? 'var(--mbl-star-earned)' : 'var(--mbl-star-unearned)'" />
    </span>
    <span class="proto-row__title">{{ book.bookName }}</span>
    <span v-if="showNotes && book.notesCount" class="proto-row__notes">{{ book.notesCount }} {{ book.notesCount === 1 ? 'Note' : 'Notes' }}</span>
    <span class="proto-row__trailing"><slot name="trailing">{{ book.versePercentage }}%</slot></span>
    <span class="proto-row__bar"><segment-bar :segments="segments" /></span>
  </span>
</template>

<script setup lang="ts">
import type { Segment } from '@mybiblelog/shared';
import SegmentBar from '~/components/bible/SegmentBar.vue';
import StarIcon from '~/components/svg/StarIcon.vue';
import type { ChecklistBook } from '~/composables/useChapterChecklist';

defineProps<{
  book: ChecklistBook;
  segments: Array<Segment & { percentage: number }>;
  showNotes: boolean;
}>();
</script>

<style scoped>
.proto-row {
  display: grid;
  grid-template:
    "icon title notes trailing" auto
    "icon bar   bar   bar" auto
    / auto auto 1fr auto;
  width: 100%;
  text-align: left;
}
.proto-row__icon { grid-area: icon; margin-right: var(--mbl-space-xs); display: flex; align-items: center; }
.proto-row__title, .proto-row__trailing { font-size: 0.8rem; font-weight: bold; padding-bottom: var(--mbl-space-xs); }
.proto-row__title { grid-area: title; }
.proto-row__trailing { grid-area: trailing; text-align: right; min-width: 3rem; display: flex; justify-content: flex-end; align-items: center; }
.proto-row__notes {
  grid-area: notes;
  place-self: baseline end;
  margin: 0 var(--mbl-space-md) 0 1em;
  padding: 0 0.5em;
  font-size: 0.8em;
  color: var(--mbl-text-subtle);
  background: var(--mbl-bg-hover-strong);
  border-radius: var(--mbl-radius-pill);
}
.proto-row__bar { grid-area: bar; }
</style>
