import dayjs from "dayjs";
import { create } from "zustand";
import {
  type DateVerseCounts,
  type DateVerseCountsMap,
  recomputeDateVerseCounts,
} from "@mybiblelog/shared";
import { getCache, setCache } from "@/src/storage/dateVerseCountsCache";
import { subscribeDerivedRecompute } from "@/src/stores/derivedRecompute";
import { useLogEntriesStore } from "@/src/stores/logEntries";
import { useUserSettingsStore } from "@/src/stores/userSettings";

/**
 * Date-verse-counts store (Zustand).
 *
 * Holds the per-date verse-count map from shared `recomputeDateVerseCounts`
 * (the web store uses the same function), with the user's `lookBackDate` as the
 * tracker start. Unlike web, the map is cached in AsyncStorage (see
 * `storage/dateVerseCountsCache`) so the Today screen can paint before the
 * first recompute. Recomputed whenever entries or `lookBackDate` change.
 */

const DATE_VERSE_COUNTS_CACHE_KEY = "dateVerseCounts";
const DATE_VERSE_COUNTS_CACHE_MINUTES = 60 * 24;

const emptyCounts: DateVerseCounts = { total: 0, unique: 0 };

type DateVerseCountsStore = {
  jobs: number;
  dateVerseCounts: DateVerseCountsMap;
  cacheDateVerseCounts: () => Promise<void>;
};

export const useDateVerseCountsStore = create<DateVerseCountsStore>((set, get) => ({
  jobs: 0,
  dateVerseCounts: {},

  async cacheDateVerseCounts() {
    set({ jobs: get().jobs + 1 });
    try {
      // Hydrate from cache first for an immediate visual response.
      const cached = await getCache<DateVerseCountsMap>(DATE_VERSE_COUNTS_CACHE_KEY);
      if (cached && Object.keys(cached).length) {
        set({ dateVerseCounts: cached });
      }

      const logState = useLogEntriesStore.getState().state;
      if (logState.status !== "ready") return;
      const settingsState = useUserSettingsStore.getState().state;
      const trackerStartDate =
        settingsState.status === "ready" ? settingsState.settings.lookBackDate : undefined;

      // Replace (don't merge over) the previous map, and the cache with it.
      const computed = recomputeDateVerseCounts(
        logState.entries,
        dayjs().format("YYYY-MM-DD"),
        trackerStartDate
      );
      set({ dateVerseCounts: computed });
      await setCache(DATE_VERSE_COUNTS_CACHE_KEY, computed, DATE_VERSE_COUNTS_CACHE_MINUTES);
    } finally {
      set({ jobs: get().jobs - 1 });
    }
  },
}));

/** Selector helper mirroring the Nuxt `getDateVerseCounts` getter. */
export function selectDateVerseCounts(map: DateVerseCountsMap, date: string): DateVerseCounts {
  return map[date] || emptyCounts;
}

/** Hook returning the full computed map (calendar reads it by date). */
export function useDateVerseCounts(): DateVerseCountsMap {
  return useDateVerseCountsStore((s) => s.dateVerseCounts);
}

let initialized = false;

/** Recompute when log entries or the look-back date change. */
export function initDateVerseCounts(): void {
  if (initialized) return;
  initialized = true;
  subscribeDerivedRecompute(() => void useDateVerseCountsStore.getState().cacheDateVerseCounts());
}
