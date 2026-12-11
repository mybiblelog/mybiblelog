import Bible from '../bible/index.js';

/**
 * Pure state machine for the log-entry editor form.
 *
 * This is the framework-agnostic core of the `log-entry-editor` Pinia store:
 * every selection transition is a pure `(model, input) => model` function, and
 * validity/dirtiness are derived. Side effects (saving, confirm dialogs) stay
 * in the state layer, so this maps cleanly onto a React `useReducer`, a Pinia
 * store, or a mobile equivalent.
 */

export type LogEntryEditorModel = {
  id: number | string | null;
  date: string | null;
  book: number | null;
  startVerseId: number | null;
  endVerseId: number | null;
};

export const emptyLogEntryEditorModel = (): LogEntryEditorModel => ({
  id: null,
  date: null,
  book: null,
  startVerseId: null,
  endVerseId: null,
});

const clone = (model: LogEntryEditorModel): LogEntryEditorModel => ({ ...model });

/** A model is valid once it has both an end verse and a date. */
export const isLogEntryEditorValid = (model: LogEntryEditorModel): boolean =>
  Boolean(model.endVerseId && model.date);

/**
 * Normalizes an open payload into a complete model, deriving `book` from the
 * start verse id when it is not supplied explicitly.
 */
export const initLogEntryEditorModel = (
  payload: Partial<LogEntryEditorModel> = {},
): LogEntryEditorModel => {
  const model: LogEntryEditorModel = { ...emptyLogEntryEditorModel(), ...payload };
  if (!model.book && model.startVerseId) {
    model.book = Bible.parseVerseId(model.startVerseId).book;
  }
  return model;
};

/**
 * Selects a book, replacing any previous selection with the whole book: the
 * first chapter becomes the start and the last chapter the end, so a freshly
 * chosen book is immediately a valid passage the user can then narrow down.
 * (Single-chapter books collapse to that one chapter naturally.)
 */
export const selectBook = (model: LogEntryEditorModel, bookIndex: number): LogEntryEditorModel => {
  const updated = clone(model);
  updated.book = bookIndex;
  updated.startVerseId = null;
  updated.endVerseId = null;

  const lastChapter = Bible.getBookChapterCount(bookIndex);
  return selectEndChapter(selectStartChapter(updated, 1), lastChapter);
};

/** Selects a start chapter, defaulting the range to that whole chapter. */
export const selectStartChapter = (
  model: LogEntryEditorModel,
  chapterIndex: number,
): LogEntryEditorModel => {
  const bookIndex = model.book;
  if (!bookIndex) {
    return model;
  }
  const updated = clone(model);
  updated.startVerseId = Bible.makeVerseId(bookIndex, chapterIndex, 1);
  const chapterVerseCount = Bible.getChapterVerseCount(bookIndex, chapterIndex);
  updated.endVerseId = Bible.makeVerseId(bookIndex, chapterIndex, chapterVerseCount);
  return updated;
};

export const selectStartVerse = (
  model: LogEntryEditorModel,
  verseIndex: number,
): LogEntryEditorModel => {
  const bookIndex = model.book;
  const startChapter = model.startVerseId ? Bible.parseVerseId(model.startVerseId).chapter : 0;
  if (!bookIndex || !startChapter) {
    return model;
  }

  const updated = clone(model);
  updated.startVerseId = Bible.makeVerseId(bookIndex, startChapter, verseIndex);

  if (!updated.endVerseId) {
    const chapterVerseCount = Bible.getChapterVerseCount(bookIndex, startChapter);
    updated.endVerseId = Bible.makeVerseId(bookIndex, startChapter, chapterVerseCount);
  }
  else {
    const end = Bible.parseVerseId(updated.endVerseId);
    if (end.chapter === startChapter && end.verse < verseIndex) {
      const chapterVerseCount = Bible.getChapterVerseCount(bookIndex, startChapter);
      updated.endVerseId = Bible.makeVerseId(bookIndex, startChapter, chapterVerseCount);
    }
  }

  return updated;
};

export const selectEndChapter = (
  model: LogEntryEditorModel,
  chapterIndex: number,
): LogEntryEditorModel => {
  const bookIndex = model.book;
  if (!bookIndex) {
    return model;
  }
  const updated = clone(model);
  const chapterVerseCount = Bible.getChapterVerseCount(bookIndex, chapterIndex);
  updated.endVerseId = Bible.makeVerseId(bookIndex, chapterIndex, chapterVerseCount);
  return updated;
};

export const selectEndVerse = (
  model: LogEntryEditorModel,
  verseIndex: number,
): LogEntryEditorModel => {
  const bookIndex = model.book;
  const endChapter = model.endVerseId ? Bible.parseVerseId(model.endVerseId).chapter : 0;
  if (!bookIndex || !endChapter) {
    return model;
  }
  const updated = clone(model);
  updated.endVerseId = Bible.makeVerseId(bookIndex, endChapter, verseIndex);
  return updated;
};

export const updateDate = (model: LogEntryEditorModel, date: string): LogEntryEditorModel => {
  if (!date) {
    return model;
  }
  return { ...model, date };
};

/** Replaces the passage with a complete verse range, e.g. from the passage picker. */
export const setVerseRange = (
  model: LogEntryEditorModel,
  range: { startVerseId: number; endVerseId: number },
): LogEntryEditorModel => ({
  ...model,
  book: Bible.parseVerseId(range.startVerseId).book,
  startVerseId: range.startVerseId,
  endVerseId: range.endVerseId,
});
