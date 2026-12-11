import Bible from './index.js';
import type { Testament } from './options.js';

/**
 * Literary sections used to group book buttons in the passage picker. Each
 * group starts with a small label, which both helps readers find a book they
 * half-remember and teaches newcomers how the Bible is laid out.
 */
export type BookGenre =
  | 'law'
  | 'history'
  | 'poetry'
  | 'major_prophets'
  | 'minor_prophets'
  | 'gospels'
  | 'acts'
  | 'pauline_letters'
  | 'general_letters'
  | 'revelation';

// Inclusive bibleOrder ranges for the 66 common books.
const COMMON_GENRES: ReadonlyArray<[BookGenre, number, number]> = [
  ['law', 1, 5],
  ['history', 6, 17],
  ['poetry', 18, 22],
  ['major_prophets', 23, 27],
  ['minor_prophets', 28, 39],
  ['gospels', 40, 43],
  ['acts', 44, 44],
  ['pauline_letters', 45, 57],
  ['general_letters', 58, 65],
  ['revelation', 66, 66],
];

// Deuterocanonical books take the genre of the section they sit in when
// interleaved in Catholic canonical order.
const DEUTEROCANONICAL_GENRES: Readonly<Record<number, BookGenre>> = {
  67: 'history', // Tobit
  68: 'history', // Judith
  69: 'history', // 1 Maccabees
  70: 'history', // 2 Maccabees
  71: 'poetry', // Wisdom
  72: 'poetry', // Sirach
  73: 'major_prophets', // Baruch
  74: 'history', // Additions to Esther
  75: 'major_prophets', // Prayer of Azariah
  76: 'major_prophets', // Susanna
  77: 'major_prophets', // Bel and the Dragon
};

export const getBookGenre = (bibleOrder: number): BookGenre => {
  const dc = DEUTEROCANONICAL_GENRES[bibleOrder];
  if (dc) {
    return dc;
  }
  const match = COMMON_GENRES.find(([, from, to]) => bibleOrder >= from && bibleOrder <= to);
  if (!match) {
    throw new Error(`Unknown book: ${bibleOrder}`);
  }
  return match[0];
};

export type BookGroupBook = {
  value: number;
  label: string;
  deuterocanonical: boolean;
};

export type BookGenreRun = {
  genre: BookGenre;
  books: BookGroupBook[];
};

export type BookTestamentGroup = {
  testament: Testament;
  runs: BookGenreRun[];
};

/**
 * Groups a reader's canon into testaments, then consecutive runs of books
 * sharing a genre, in display order. `alwaysInclude` keeps a book visible even
 * when the reader's settings would hide it (e.g. a saved deuterocanonical
 * passage being edited with that setting off).
 */
export const getBookGroups = (
  locale = 'en',
  includeDeuterocanonical = false,
  alwaysInclude: number[] = [],
): BookTestamentGroup[] => {
  const books = Bible.getBooksForCanon(true).filter(book =>
    includeDeuterocanonical || !book.deuterocanonical || alwaysInclude.includes(book.bibleOrder),
  );

  const groups: BookTestamentGroup[] = [
    { testament: 'old', runs: [] },
    { testament: 'new', runs: [] },
  ];

  for (const book of books) {
    const group = groups[book.newTestament ? 1 : 0]!;
    const genre = getBookGenre(book.bibleOrder);
    let run = group.runs[group.runs.length - 1];
    if (!run || run.genre !== genre) {
      run = { genre, books: [] };
      group.runs.push(run);
    }
    run.books.push({
      value: book.bibleOrder,
      label: Bible.getBookName(book.bibleOrder, locale),
      deuterocanonical: book.deuterocanonical,
    });
  }

  return groups;
};
