<template>
  <div class="content-column">
    <!-- PROTOTYPE C — split targets: the row opens the book, the chip expands the checklist. -->
    <header class="page-header">
      <h2 class="mbl-title">Bible Books</h2>
      <NuxtLink class="mbl-button" :to="localePath('progress')">
        Progress <caret-right-icon style="margin-left: 0.2rem;" />
      </NuxtLink>
    </header>
    <book-list-toolbar v-model:testament="testament" v-model:sort-order="sortOrder" class="proto-toolbar" />
    <div
      v-for="book in checklist.visibleBooks.value"
      :key="book.bookIndex"
      class="proto-card"
      data-testid="proto-book"
      :data-book-index="book.bookIndex"
    >
      <div class="proto-split">
        <NuxtLink class="proto-card__button proto-split__main" :to="localePath({ name: 'books-book', params: { book: book.bookIndex } })">
          <progress-book-row :book="book" :segments="checklist.bookSegments(book.bookIndex)" :show-notes="checklist.anyBooksHaveNotes.value" />
        </NuxtLink>
        <button
          type="button"
          class="proto-split__chip"
          :class="{ complete: book.complete, open: checklist.expandedBooks.value[book.bookIndex] }"
          data-testid="proto-expand"
          @click="checklist.toggleBook(book.bookIndex)"
        >
          <checkmark-icon width="0.9rem" height="0.9rem" :stroke="book.complete ? 'var(--mbl-success-bright)' : 'currentColor'" />
          {{ book.chaptersRead }}/{{ book.totalChapters }}
          <span class="proto-chevron" :class="{ flipped: checklist.expandedBooks.value[book.bookIndex] }">
            <triangle-down-icon width="1rem" height="1rem" />
          </span>
        </button>
      </div>
      <checklist-chapter-grid
        v-if="checklist.expandedBooks.value[book.bookIndex]"
        :chapters="book.chapters"
        :celebrating="checklist.celebratingChapters.value"
        @toggle="checklist.toggleChapter"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import BookListToolbar from '~/components/bible/BookListToolbar.vue';
import ChecklistChapterGrid from '~/components/prototypes/ChecklistChapterGrid.vue';
import ProgressBookRow from '~/components/prototypes/ProgressBookRow.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import TriangleDownIcon from '~/components/svg/TriangleDownIcon.vue';
import { useAppInitStore } from '~/stores/app-init';
import '~/components/prototypes/prototype.css';

definePageMeta({ middleware: ['auth'] });
useHead({ title: 'Prototype C — Split-tap card' });

const localePath = useLocalePath();
const checklist = useChapterChecklist();
const { testament, sortOrder } = useBookListPrefs();

onMounted(() => useAppInitStore().loadUserData());
</script>

<style scoped>
.proto-split { display: flex; align-items: stretch; }
.proto-split__main { flex: 1; min-width: 0; text-decoration: none; }
.proto-split__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-2xs);
  align-self: center;
  margin: 0 var(--mbl-space-xs);
  padding: var(--mbl-space-2xs) var(--mbl-space-xs);
  border: 1px solid var(--mbl-border-strong);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-bg-muted);
  color: inherit;
  font: inherit;
  font-size: 0.75rem;
  font-weight: bold;
  white-space: nowrap;
  cursor: pointer;
}
.proto-split__chip.open { border-color: var(--mbl-success-bright); }
</style>
