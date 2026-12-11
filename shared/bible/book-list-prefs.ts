import type { BookSortOrder, TestamentFilter } from './options.js';

/**
 * Per-device filter and order for the Bible books lists. Each app persists it
 * its own way (web: a cookie so SSR renders the saved order; mobile:
 * AsyncStorage). Stored as one object so new options can be added without a
 * migration; `normalizeBookListPrefs` repairs any missing or unknown field.
 */
export type BookListPrefs = {
  testament: TestamentFilter;
  sortOrder: BookSortOrder;
};

export const DEFAULT_BOOK_LIST_PREFS: Readonly<BookListPrefs> = { testament: 'all', sortOrder: 'numerical' };

const TESTAMENT_FILTERS: readonly TestamentFilter[] = ['all', 'old', 'new'];
const BOOK_SORT_ORDERS: readonly BookSortOrder[] = ['numerical', 'alphabetical'];

const pick = <T extends string>(allowed: readonly T[], value: unknown, fallback: T): T =>
  (allowed as readonly unknown[]).includes(value) ? value as T : fallback;

export function normalizeBookListPrefs(raw: unknown): BookListPrefs {
  const prefs = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof BookListPrefs, unknown>>;
  return {
    testament: pick(TESTAMENT_FILTERS, prefs.testament, DEFAULT_BOOK_LIST_PREFS.testament),
    sortOrder: pick(BOOK_SORT_ORDERS, prefs.sortOrder, DEFAULT_BOOK_LIST_PREFS.sortOrder),
  };
}
