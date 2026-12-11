import { create } from "zustand";
import {
  DEFAULT_BOOK_LIST_PREFS,
  normalizeBookListPrefs,
  type BookListPrefs,
  type BookSortOrder,
  type TestamentFilter,
} from "@mybiblelog/shared";
import { appStorage } from "@/src/storage/keys";

/**
 * Book-list view preferences (Zustand), shared by the Bible Books and Chapter
 * Checklist screens: which testament is shown and the order books are listed
 * in. Device-local, like web's `mbl_book_list` cookie; the shape, defaults and
 * normalization come from `@mybiblelog/shared`.
 */

type BookListPrefsStore = {
  prefs: BookListPrefs;
  /** Set once the user changes a preference, so a late hydrate can't overwrite it. */
  touched: boolean;
  update: (patch: Partial<BookListPrefs>) => void;
};

export const useBookListPrefsStore = create<BookListPrefsStore>((set, get) => ({
  prefs: DEFAULT_BOOK_LIST_PREFS,
  touched: false,

  update(patch) {
    const prefs = { ...get().prefs, ...patch };
    set({ prefs, touched: true });
    void appStorage.set("bookListPrefs", prefs);
  },
}));

let initialized = false;

export function initBookListPrefs(): void {
  if (initialized) return;
  initialized = true;

  void (async () => {
    const stored = await appStorage.get("bookListPrefs");
    if (stored && !useBookListPrefsStore.getState().touched) {
      useBookListPrefsStore.setState({ prefs: normalizeBookListPrefs(stored) });
    }
  })();
}

export function useBookListPrefs(): BookListPrefs {
  return useBookListPrefsStore((s) => s.prefs);
}

export const bookListPrefsActions = {
  setTestament: (testament: TestamentFilter) =>
    useBookListPrefsStore.getState().update({ testament }),
  setSortOrder: (sortOrder: BookSortOrder) =>
    useBookListPrefsStore.getState().update({ sortOrder }),
};
