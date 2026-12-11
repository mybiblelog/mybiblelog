import dayjs from 'dayjs';
import { Bible, computeBibleProgress, filterAndSortBookOptions, getBookOptions, withSegmentPercentages } from '@mybiblelog/shared';
import { useLogEntriesStore } from '~/stores/log-entries';
import { usePassageNotesStore } from '~/stores/passage-notes';
import { useToastStore } from '~/stores/toast';
import { useUserSettingsStore } from '~/stores/user-settings';

/*
 * PROTOTYPE ONLY — backs the throwaway pages under `pages/prototypes/books-checklist/`,
 * which explore merging the Bible Books and Chapter Checklist pages. It is a trimmed
 * lift of `pages/checklist.vue`'s script (no browser cache, no busy bar) plus the
 * verse-level progress `BibleReport.vue` shows. Delete it with the prototypes.
 */

export type ChecklistChapter = { bookIndex: number; chapterIndex: number; complete: boolean };
export type ChecklistBook = {
  bookIndex: number;
  bookName: string;
  totalChapters: number;
  chaptersRead: number;
  chapterPercentage: number;
  versePercentage: number;
  complete: boolean;
  notesCount: number;
  chapters: ChecklistChapter[];
};

const CELEBRATION_MS = 1600;

export function useChapterChecklist() {
  const { locale } = useI18n();
  const logEntriesStore = useLogEntriesStore();
  const passageNotesStore = usePassageNotesStore();
  const userSettingsStore = useUserSettingsStore();

  const includeDeuterocanonical = computed(() => userSettingsStore.settings.includeDeuterocanonical);
  const logEntries = computed(() => logEntriesStore.currentLogEntries ?? []);
  const { testament, sortOrder } = useBookListPrefs();

  const books = computed<ChecklistBook[]>(() => {
    const progress = computeBibleProgress(logEntries.value, { includeDeuterocanonical: includeDeuterocanonical.value });
    return progress.books.map((book) => {
      const verses = Bible.countUniqueBookRangeVerses(book.bookIndex, logEntries.value);
      return {
        bookIndex: book.bookIndex,
        bookName: Bible.getBookName(book.bookIndex, locale.value),
        totalChapters: book.totalChapters,
        chaptersRead: book.chaptersRead,
        chapterPercentage: book.percentage,
        versePercentage: Math.floor(verses / Bible.getBookVerseCount(book.bookIndex) * 100),
        complete: book.complete,
        notesCount: passageNotesStore.bookNoteCounts[book.bookIndex] || 0,
        chapters: book.chapters.map(chapter => ({
          bookIndex: book.bookIndex,
          chapterIndex: chapter.chapterIndex,
          complete: chapter.complete,
        })),
      };
    });
  });

  const visibleBooks = computed(() => {
    const byIndex = new Map(books.value.map(book => [book.bookIndex, book]));
    return filterAndSortBookOptions(getBookOptions(locale.value, includeDeuterocanonical.value), {
      testament: testament.value,
      sortOrder: sortOrder.value,
      locale: locale.value,
    })
      .map(option => byIndex.get(option.value))
      .filter((book): book is ChecklistBook => book !== undefined);
  });

  const anyBooksHaveNotes = computed(() => passageNotesStore.anyBooksHaveNotes);

  function bookSegments(bookIndex: number) {
    return withSegmentPercentages(Bible.generateBookSegments(bookIndex, logEntries.value), Bible.getBookVerseCount(bookIndex));
  }

  function chapterSegments(bookIndex: number, chapterIndex: number) {
    return withSegmentPercentages(
      Bible.generateBookChapterSegments(bookIndex, chapterIndex, logEntries.value),
      Bible.getChapterVerseCount(bookIndex, chapterIndex),
    );
  }

  const expandedBooks = ref<Record<number, boolean>>({});
  function toggleBook(bookIndex: number) {
    expandedBooks.value[bookIndex] = !expandedBooks.value[bookIndex];
  }

  const busyChapters = ref(new Set<string>());
  const celebratingChapters = ref(new Set<string>());

  function celebrate(key: string) {
    celebratingChapters.value.add(key);
    setTimeout(() => celebratingChapters.value.delete(key), CELEBRATION_MS);
  }

  async function toggleChapter(bookIndex: number, chapterIndex: number) {
    const key = `${bookIndex}.${chapterIndex}`;
    if (busyChapters.value.has(key)) { return; }
    const toastStore = useToastStore();
    busyChapters.value.add(key);

    const date = dayjs().format('YYYY-MM-DD');
    const startVerseId = Bible.makeVerseId(bookIndex, chapterIndex, 1);
    const endVerseId = Bible.makeVerseId(bookIndex, chapterIndex, Bible.getChapterVerseCount(bookIndex, chapterIndex));
    const isComplete = books.value
      .find(book => book.bookIndex === bookIndex)?.chapters
      .find(chapter => chapter.chapterIndex === chapterIndex)?.complete === true;

    try {
      if (isComplete) {
        const match = logEntries.value.find(entry =>
          entry.date === date && entry.startVerseId === startVerseId && entry.endVerseId === endVerseId,
        );
        if (match) {
          await logEntriesStore.deleteLogEntry(match.id);
        }
        else {
          toastStore.add({ type: 'info', text: 'This chapter was logged in another entry; edit it on the Calendar page.' });
        }
      }
      else {
        await logEntriesStore.createLogEntry({ date, startVerseId, endVerseId });
        celebrate(key);
      }
    }
    catch {
      toastStore.add({ type: 'error', text: 'Unable to save.' });
    }
    finally {
      busyChapters.value.delete(key);
    }
  }

  onMounted(() => {
    passageNotesStore.loadBookNoteCounts();
  });

  return {
    books,
    visibleBooks,
    anyBooksHaveNotes,
    bookSegments,
    chapterSegments,
    expandedBooks,
    toggleBook,
    busyChapters,
    celebratingChapters,
    toggleChapter,
  };
}
