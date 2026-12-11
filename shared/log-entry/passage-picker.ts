import Bible from '../bible/index.js';
import type { VerseRange } from '../bible/index.js';

/**
 * Framework-agnostic state machine behind the passage picker used to log
 * reading and to attach passages to notes.
 *
 * The flow is: Books → (Chapters) → Passage. Choosing a chapter lands on the
 * Passage screen with the whole chapter already selected, so the common case
 * needs no verse step; tapping verses narrows the selection from there.
 *
 * Every transition is pure: `(state, input) => state`. The resulting verse
 * range is derived with `toRange`, never stored.
 */

export type PassagePickerScreen = 'books' | 'chapters' | 'passage';

export type PassagePickerState = {
  screen: PassagePickerScreen;
  /** Selected book (bibleOrder), or 0 for none. */
  book: number;
  /** True when the whole book is selected (no chapter chosen). */
  wholeBook: boolean;
  /** First and last chapter of the selection, or 0 when none is chosen. */
  startChapter: number;
  endChapter: number;
  /** Start verse in `startChapter`; null means "from the start of the chapter". */
  startVerse: number | null;
  /** End verse in `endChapter`; null means "to the end of the chapter". */
  endVerse: number | null;
  /** True while the next chapter-strip tap sets the end of a chapter range. */
  extending: boolean;
  /** True after a first verse tap, while a second tap would make a range. */
  versePending: boolean;
};

export const emptyPassagePicker = (): PassagePickerState => ({
  screen: 'books',
  book: 0,
  wholeBook: false,
  startChapter: 0,
  endChapter: 0,
  startVerse: null,
  endVerse: null,
  extending: false,
  versePending: false,
});

const clearedSelection = {
  wholeBook: false,
  startChapter: 0,
  endChapter: 0,
  startVerse: null,
  endVerse: null,
  extending: false,
  versePending: false,
} as const;

/** The verse range the current state selects, or null when it selects nothing. */
export const toRange = (state: PassagePickerState): VerseRange | null => {
  const { book } = state;
  if (!book) {
    return null;
  }
  if (state.wholeBook) {
    const lastChapter = Bible.getBookChapterCount(book);
    return {
      startVerseId: Bible.makeVerseId(book, 1, 1),
      endVerseId: Bible.makeVerseId(book, lastChapter, Bible.getChapterVerseCount(book, lastChapter)),
    };
  }
  if (!state.startChapter || !state.endChapter) {
    return null;
  }
  const endVerse = state.endVerse ?? Bible.getChapterVerseCount(book, state.endChapter);
  return {
    startVerseId: Bible.makeVerseId(book, state.startChapter, state.startVerse ?? 1),
    endVerseId: Bible.makeVerseId(book, state.endChapter, endVerse),
  };
};

export const isSameRange = (a: VerseRange | null | undefined, b: VerseRange | null | undefined): boolean =>
  Boolean(a && b && a.startVerseId === b.startVerseId && a.endVerseId === b.endVerseId);

/**
 * Builds the state for an existing value, opening on the screen that shows it
 * best: a whole book opens on its chapter grid with "Whole book" on, anything
 * else opens on the Passage screen. Verses spanning whole chapters are stored
 * as null so the grid shows "whole chapter" rather than two explicit ends.
 */
export const fromRange = (range: VerseRange | null | undefined): PassagePickerState => {
  if (!range) {
    return emptyPassagePicker();
  }
  const start = Bible.parseVerseId(range.startVerseId);
  const end = Bible.parseVerseId(range.endVerseId);
  const book = start.book;
  const chapterCount = Bible.getBookChapterCount(book);
  const wholeChapters = start.verse === 1 && end.verse === Bible.getChapterVerseCount(book, end.chapter);

  if (wholeChapters && start.chapter === 1 && end.chapter === chapterCount && chapterCount > 1) {
    return { ...emptyPassagePicker(), screen: 'chapters', book, wholeBook: true };
  }

  return {
    ...emptyPassagePicker(),
    screen: 'passage',
    book,
    startChapter: start.chapter,
    endChapter: end.chapter,
    startVerse: wholeChapters ? null : start.verse,
    endVerse: wholeChapters ? null : end.verse,
  };
};

/**
 * Opens a book, clearing any previous selection. A one-chapter book skips the
 * chapter grid and lands on its verses with the whole chapter selected.
 */
export const openBook = (_state: PassagePickerState, book: number): PassagePickerState => {
  if (Bible.getBookChapterCount(book) === 1) {
    return { ...emptyPassagePicker(), screen: 'passage', book, startChapter: 1, endChapter: 1 };
  }
  return { ...emptyPassagePicker(), screen: 'chapters', book };
};

/** Selects the whole of the current book. */
export const selectWholeBook = (state: PassagePickerState): PassagePickerState => {
  if (!state.book) {
    return state;
  }
  return { ...state, ...clearedSelection, screen: 'chapters', wholeBook: true };
};

/** Picks a chapter from the chapter grid: the whole chapter becomes the selection. */
export const pickChapter = (state: PassagePickerState, chapter: number): PassagePickerState => ({
  ...state,
  ...clearedSelection,
  screen: 'passage',
  startChapter: chapter,
  endChapter: chapter,
});

/** Toggles "Through…" mode, where the next strip tap sets the end chapter. */
export const toggleThrough = (state: PassagePickerState): PassagePickerState => ({
  ...state,
  extending: !state.extending,
});

/**
 * Handles a tap on the chapter strip. Normally it switches to that chapter (so
 * a mis-tap is a one-tap fix); in "Through…" mode it extends the selection to
 * a chapter range instead. Either way the verses reset to whole chapters.
 */
export const tapStripChapter = (state: PassagePickerState, chapter: number): PassagePickerState => {
  let startChapter = chapter;
  let endChapter = chapter;
  if (state.extending) {
    startChapter = Math.min(state.startChapter, chapter);
    endChapter = Math.max(state.startChapter, chapter);
  }
  return {
    ...state,
    wholeBook: false,
    startChapter,
    endChapter,
    startVerse: null,
    endVerse: null,
    extending: false,
    versePending: false,
  };
};

/**
 * Handles a verse tap when a single chapter is selected: the first tap selects
 * one verse and waits; a second tap on another verse makes a range; tapping
 * the waiting verse again goes back to the whole chapter.
 */
export const tapVerse = (state: PassagePickerState, verse: number): PassagePickerState => {
  if (state.versePending && state.startVerse !== null) {
    if (verse === state.startVerse) {
      return { ...state, startVerse: null, endVerse: null, versePending: false };
    }
    return {
      ...state,
      startVerse: Math.min(verse, state.startVerse),
      endVerse: Math.max(verse, state.startVerse),
      versePending: false,
    };
  }
  return { ...state, startVerse: verse, endVerse: verse, versePending: true };
};

/** Sets a verse range in one step (e.g. dragging across verses with a mouse). */
export const selectVerseRange = (state: PassagePickerState, from: number, to: number): PassagePickerState => ({
  ...state,
  startVerse: Math.min(from, to),
  endVerse: Math.max(from, to),
  versePending: false,
});

/** Sets the start verse when the selection spans several chapters. */
export const setStartVerse = (state: PassagePickerState, verse: number): PassagePickerState => ({
  ...state,
  startVerse: verse,
  versePending: false,
});

/** Sets the end verse when the selection spans several chapters. */
export const setEndVerse = (state: PassagePickerState, verse: number): PassagePickerState => ({
  ...state,
  endVerse: verse,
  versePending: false,
});

/** Resets the verses to whole chapters. */
export const clearVerses = (state: PassagePickerState): PassagePickerState => ({
  ...state,
  startVerse: null,
  endVerse: null,
  versePending: false,
});

/** Goes back to the book list, keeping the book so it can be highlighted there. */
export const backToBooks = (state: PassagePickerState): PassagePickerState => ({
  ...state,
  screen: 'books',
  extending: false,
  versePending: false,
});
