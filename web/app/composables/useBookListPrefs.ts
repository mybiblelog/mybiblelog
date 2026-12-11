import {
  DEFAULT_BOOK_LIST_PREFS,
  normalizeBookListPrefs,
  type BookListPrefs,
  type BookSortOrder,
  type TestamentFilter,
} from '@mybiblelog/shared';

/**
 * Per-device filter and order for the Bible Books list.
 *
 * Kept in a cookie rather than the Web Storage registry (`helpers/app-storage.ts`)
 * because SSR has to render the saved order; a client-only store would make
 * the list reshuffle after hydration. Stored as one object so new options
 * (e.g. deuterocanonical books) can be added without a migration.
 */
export function useBookListPrefs() {
  const cookie = useCookie<BookListPrefs>('mbl_book_list', {
    default: () => ({ ...DEFAULT_BOOK_LIST_PREFS }),
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });

  const prefs = computed(() => normalizeBookListPrefs(cookie.value));

  const update = (patch: Partial<BookListPrefs>) => {
    cookie.value = { ...prefs.value, ...patch };
  };

  const testament = computed<TestamentFilter>({
    get: () => prefs.value.testament,
    set: (value) => { update({ testament: value }); },
  });

  const sortOrder = computed<BookSortOrder>({
    get: () => prefs.value.sortOrder,
    set: (value) => { update({ sortOrder: value }); },
  });

  return { testament, sortOrder };
}
