<template>
  <div class="content-column">
    <!-- PROTOTYPE B — one card per book: progress row on top, tap to expand the checklist inline. -->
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
      <button type="button" class="proto-card__button" data-testid="proto-expand" @click="checklist.toggleBook(book.bookIndex)">
        <progress-book-row :book="book" :segments="checklist.bookSegments(book.bookIndex)" :show-notes="checklist.anyBooksHaveNotes.value">
          <template #trailing>
            {{ book.versePercentage }}%
            <span class="proto-chevron" :class="{ flipped: checklist.expandedBooks.value[book.bookIndex] }">
              <triangle-down-icon width="1.25rem" height="1.25rem" />
            </span>
          </template>
        </progress-book-row>
      </button>
      <template v-if="checklist.expandedBooks.value[book.bookIndex]">
        <checklist-chapter-grid
          :chapters="book.chapters"
          :celebrating="checklist.celebratingChapters.value"
          @toggle="checklist.toggleChapter"
        />
        <div class="proto-card__footer">
          <span>{{ book.chaptersRead }} of {{ book.totalChapters }} chapters checked</span>
          <NuxtLink class="mbl-button mbl-button--sm" :to="localePath({ name: 'books-book', params: { book: book.bookIndex } })">
            Book details <caret-right-icon style="margin-left: 0.2rem;" />
          </NuxtLink>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import BookListToolbar from '~/components/bible/BookListToolbar.vue';
import ChecklistChapterGrid from '~/components/prototypes/ChecklistChapterGrid.vue';
import ProgressBookRow from '~/components/prototypes/ProgressBookRow.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import TriangleDownIcon from '~/components/svg/TriangleDownIcon.vue';
import { useAppInitStore } from '~/stores/app-init';
import '~/components/prototypes/prototype.css';

definePageMeta({ middleware: ['auth'] });
useHead({ title: 'Prototype B — Unified card' });

const localePath = useLocalePath();
const checklist = useChapterChecklist();
const { testament, sortOrder } = useBookListPrefs();

onMounted(() => useAppInitStore().loadUserData());
</script>
