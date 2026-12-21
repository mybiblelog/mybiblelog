<template>
  <button
    class="chapter-report"
    :disabled="!hydrated"
    data-testid="book-report-chapter"
    :data-chapter="report.chapterIndex"
    :data-verses-read="report.versesRead"
    :data-total-verses="report.totalVerses"
    @click="openActionSheet"
  >
    <div class="chapter-report--indicator">
      <div class="chapter-report--indicator--icon">
        <star-icon width="100%" height="100%" :fill="report.percentage === 100 ? 'var(--mbl-star-earned)' : 'var(--mbl-star-unearned)'" />
      </div>
      <div class="chapter-report--index">
        {{ report.chapterIndex }}
      </div>
      <div class="chapter-report--fraction">
        {{ report.versesRead }} / {{ report.totalVerses }}
      </div>
    </div>
    <segment-bar class="chapter-report--completion" :segments="report.segments" />
  </button>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import type { Segment } from '@mybiblelog/shared';
import SegmentBar from '~/components/bible/SegmentBar.vue';
import StarIcon from '~/components/svg/StarIcon.vue';
import { useActionSheetStore } from '~/stores/action-sheet';

type SegmentWithPercentage = Segment & { percentage: number };

const hydrated = ref(false);
onMounted(() => { hydrated.value = true; });

const props = defineProps<{
  report: {
    chapterIndex: number;
    bookIndex: number;
    totalVerses: number;
    versesRead: number;
    percentage: number;
    segments: Array<SegmentWithPercentage>;
  };
}>();

const emit = defineEmits<{
  createLogEntry: [bookIndex: number, chapterIndex: number];
  takeNoteOnChapter: [bookIndex: number, chapterIndex: number];
  viewNotesForChapter: [bookIndex: number, chapterIndex: number];
  viewReadingLogForChapter: [bookIndex: number, chapterIndex: number];
}>();

const { t, locale } = useTranslation('progress', { keyPrefix: 'chapterReport' });
const { t: tc } = useTranslation('common');
const { openChapterInBible } = useOpenInBible();

const sheetTitle = computed(() => {
  const bookName = Bible.getBookName(props.report.bookIndex, locale.value);
  return `${bookName} ${props.report.chapterIndex}`;
});

function openActionSheet() {
  const actionSheetStore = useActionSheetStore();
  actionSheetStore.openSheet({
    title: sheetTitle.value,
    actions: [
      {
        label: tc('log_actions.open_bible'),
        callback: () => openChapterInBible(props.report.bookIndex, props.report.chapterIndex),
      },
      {
        label: tc('log_actions.log_reading'),
        callback: () => emit('createLogEntry', props.report.bookIndex, props.report.chapterIndex),
      },
      {
        label: tc('log_actions.take_note'),
        callback: () => emit('takeNoteOnChapter', props.report.bookIndex, props.report.chapterIndex),
      },
      {
        label: tc('log_actions.view_notes'),
        callback: () => emit('viewNotesForChapter', props.report.bookIndex, props.report.chapterIndex),
      },
      {
        label: t('view_reading_log'),
        callback: () => emit('viewReadingLogForChapter', props.report.bookIndex, props.report.chapterIndex),
      },
    ],
  });
}
</script>

<style>
.chapter-report {
  border: none;
  background: var(--mbl-bg-elevated);
  cursor: pointer;
  margin: var(--mbl-space-xs);
  padding: var(--mbl-space-xs);
  border-radius: var(--mbl-radius-lg);
  box-shadow: var(--mbl-shadow-card);
  flex-basis: calc(25% - 1rem);
  position: relative;
  transition: 0.1s;
}

@media (min-width: 500px) {
  .chapter-report { flex-basis: calc(100% / 5 - 1rem); }
}

@mixin mbl-tablet {
  .chapter-report { flex-basis: calc(100% / 6 - 1rem); }
}

.chapter-report:hover {
  transition: 0.2s;
  box-shadow: var(--mbl-shadow-card-raised);
}

.chapter-report--indicator {
  position: relative;
  width: 100%;
  padding-bottom: 100%;
  min-height: 3.5rem;
  margin-bottom: var(--mbl-space-2xs);
}

.chapter-report--indicator--icon {
  position: absolute;
  inset: 20%;
}

.chapter-report--index {
  position: absolute;
  top: 0;
  left: 0;
  font-weight: bold;
  font-size: 1.2rem;
}

.chapter-report--fraction {
  position: absolute;
  bottom: 0;
  right: 0;
  font-size: 0.8rem;
  font-weight: bold;
  white-space: nowrap;
}
</style>
