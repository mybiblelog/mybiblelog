<template>
  <div class="proto-chapter-grid">
    <!-- PROTOTYPE ONLY: the checklist page's chapter grid, extracted for pages/prototypes/books-checklist. -->
    <button
      v-for="chapter in chapters"
      :key="chapter.chapterIndex"
      type="button"
      class="proto-chapter-cell"
      data-testid="chapter-card"
      :data-chapter="chapter.chapterIndex"
      :data-complete="chapter.complete || undefined"
      @click="emit('toggle', chapter.bookIndex, chapter.chapterIndex)"
    >
      <span class="proto-chapter-cell__check">
        <checkmark-icon
          width="100%"
          height="100%"
          :stroke="chapter.complete ? 'var(--mbl-success-bright)' : 'transparent'"
          :draw="celebrating.has(`${chapter.bookIndex}.${chapter.chapterIndex}`)"
        />
        <particle-burst
          v-if="celebrating.has(`${chapter.bookIndex}.${chapter.chapterIndex}`)"
          :count="8"
          :min-distance="20"
          :max-distance="40"
          :min-size="5"
          :max-size="12"
          :end-scale="0.9"
          :delay-ms="400"
          :duration-ms="700"
          color="var(--mbl-success-bright)"
          alt-color="var(--mbl-success)"
        />
      </span>
      <span class="proto-chapter-cell__number">{{ chapter.chapterIndex }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import ParticleBurst from '~/components/ui/ParticleBurst.vue';
import type { ChecklistChapter } from '~/composables/useChapterChecklist';

defineProps<{ chapters: ChecklistChapter[]; celebrating: Set<string> }>();
const emit = defineEmits<{ toggle: [bookIndex: number, chapterIndex: number] }>();
</script>

<style scoped>
.proto-chapter-grid {
  display: grid;
  gap: var(--mbl-space-xs);
  grid-template-columns: repeat(5, 1fr);
  padding: var(--mbl-space-xs);
}

@mixin mbl-tablet { .proto-chapter-grid { grid-template-columns: repeat(6, 1fr); } }

@mixin mbl-desktop { .proto-chapter-grid { grid-template-columns: repeat(8, 1fr); } }

@media screen and (min-width: 1216px) { .proto-chapter-grid { grid-template-columns: repeat(10, 1fr); } }

.proto-chapter-cell {
  padding: var(--mbl-space-xs);
  background: var(--mbl-bg);
  color: inherit;
  font: inherit;
  border-radius: var(--mbl-radius-xl);
  border: 1px solid var(--mbl-border);
  cursor: pointer;
  transition: 0.1s;
}
.proto-chapter-cell:hover { background: var(--mbl-bg-hover-light); }
.proto-chapter-cell__check { position: relative; display: block; }
.proto-chapter-cell__number { display: block; text-align: center; font-weight: bold; }
</style>
