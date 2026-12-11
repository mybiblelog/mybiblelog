<template>
  <div class="content-column">
    <!-- PROTOTYPE A — one page, a Progress | Checklist mode switch. -->
    <header class="page-header">
      <h2 class="mbl-title">Bible Books</h2>
      <NuxtLink class="mbl-button" :to="localePath('progress')">
        Progress <caret-right-icon style="margin-left: 0.2rem;" />
      </NuxtLink>
    </header>
    <div class="proto-segmented" data-testid="proto-mode">
      <button type="button" :class="{ active: mode === 'progress' }" @click="setMode('progress')">Progress</button>
      <button type="button" :class="{ active: mode === 'checklist' }" @click="setMode('checklist')">Checklist</button>
    </div>
    <book-list-toolbar v-model:testament="testament" v-model:sort-order="sortOrder" class="proto-toolbar" />

    <template v-if="mode === 'progress'">
      <div
        v-for="book in checklist.visibleBooks.value"
        :key="book.bookIndex"
        class="proto-card"
        data-testid="proto-book"
        :data-book-index="book.bookIndex"
      >
        <button type="button" class="proto-card__button" @click="openBook(book.bookIndex)">
          <progress-book-row :book="book" :segments="checklist.bookSegments(book.bookIndex)" :show-notes="checklist.anyBooksHaveNotes.value" />
        </button>
      </div>
    </template>

    <template v-else>
      <div
        v-for="book in checklist.visibleBooks.value"
        :key="book.bookIndex"
        class="proto-card"
        data-testid="proto-book"
        :data-book-index="book.bookIndex"
      >
        <button type="button" class="proto-card__button proto-check-header" data-testid="proto-expand" @click="checklist.toggleBook(book.bookIndex)">
          <span class="proto-check-header__icon"><checkmark-icon v-if="book.complete" width="100%" height="100%" /></span>
          <span class="proto-check-header__name">{{ book.bookName }}</span>
          <span class="proto-check-header__fraction">{{ book.chaptersRead }} / {{ book.totalChapters }}</span>
          <span class="proto-check-header__toggle proto-chevron" :class="{ flipped: checklist.expandedBooks.value[book.bookIndex] }">
            <triangle-down-icon width="2rem" height="2rem" />
          </span>
          <span class="proto-check-header__bar">
            <completion-bar :percentage="book.chapterPercentage" foreground-color="var(--mbl-success-bright)" />
          </span>
        </button>
        <checklist-chapter-grid
          v-if="checklist.expandedBooks.value[book.bookIndex]"
          :chapters="book.chapters"
          :celebrating="checklist.celebratingChapters.value"
          @toggle="checklist.toggleChapter"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BookListToolbar from '~/components/bible/BookListToolbar.vue';
import ChecklistChapterGrid from '~/components/prototypes/ChecklistChapterGrid.vue';
import ProgressBookRow from '~/components/prototypes/ProgressBookRow.vue';
import CompletionBar from '~/components/ui/CompletionBar.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';
import TriangleDownIcon from '~/components/svg/TriangleDownIcon.vue';
import { useAppInitStore } from '~/stores/app-init';
import '~/components/prototypes/prototype.css';

definePageMeta({ middleware: ['auth'] });
useHead({ title: 'Prototype A — Mode toggle' });

const localePath = useLocalePath();
const route = useRoute();
const router = useRouter();
const checklist = useChapterChecklist();
const { testament, sortOrder } = useBookListPrefs();

// Mode lives in the URL so the nav's "Bible Books" and "Chapter Checklist" links
// can both land here, each in its own mode.
const mode = computed(() => (route.query.mode === 'checklist' ? 'checklist' : 'progress'));
function setMode(value: 'progress' | 'checklist') {
  router.replace({ query: { ...route.query, mode: value } });
}

function openBook(bookIndex: number) {
  router.push(localePath({ name: 'books-book', params: { book: bookIndex } }));
}

onMounted(() => useAppInitStore().loadUserData());
</script>

<style scoped>
.proto-check-header {
  display: grid;
  grid-template-columns: 2rem 1fr 1fr 2rem;
  font-size: 0.8rem;
  font-weight: bold;
}
.proto-check-header__icon { grid-area: 1 / 1 / 3 / 2; width: 1.5rem; display: flex; }
.proto-check-header__name { grid-area: 1 / 2 / 2 / 3; }
.proto-check-header__fraction { grid-area: 1 / 3 / 2 / 4; text-align: right; }
.proto-check-header__bar { grid-area: 2 / 2 / 3 / 4; }
.proto-check-header__toggle { grid-area: 1 / 4 / 3 / 5; }
</style>
