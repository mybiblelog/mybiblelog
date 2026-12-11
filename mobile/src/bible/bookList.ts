import {
  filterAndSortBookOptions,
  getAllBookOptions,
  type BookListPrefs,
} from "@mybiblelog/shared";

/**
 * Filters per-book items to the chosen testament and puts them in the chosen
 * display order (canonical, or alphabetical by localized name). Pure view
 * concern: the input decides which books (i.e. the reader's canon) appear.
 * Returns a new array.
 */
export function filterAndSortBooks<T extends { bookIndex: number }>(
  books: readonly T[],
  { testament, sortOrder }: BookListPrefs,
  locale: string
): T[] {
  const byIndex = new Map(books.map((book) => [book.bookIndex, book]));
  return filterAndSortBookOptions(getAllBookOptions(locale), { testament, sortOrder, locale })
    .map((option) => byIndex.get(option.value))
    .filter((book): book is T => book !== undefined);
}
