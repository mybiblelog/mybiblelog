import {
  Bible,
  describeReadingSuggestion,
  getReadingSuggestions,
  withNewVerseCounts,
} from "@mybiblelog/shared";
import { useMemo } from "react";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { createMobileTranslator } from "@/src/i18n/sharedTranslator";
import type { StoredLogEntry } from "@/src/storage/logEntries";

export type DisplayReadingSuggestion = {
  startVerseId: number;
  endVerseId: number;
  /** Human-readable passage, e.g. "Genesis 2". */
  passageLabel: string;
  /** Why this passage is suggested, rendered in the user's locale. */
  contextMessage: string;
  /** Verses in the suggestion the user has not yet read. */
  newVerseCount: number;
};

/**
 * Reading suggestions for the Today screen (web `reading-suggestions` store
 * equivalent). Pure derivation of the log entries — the shared algorithm
 * returns structured context, which shared `describeReadingSuggestion`
 * renders through a mobile `Translator`.
 *
 * @param entries the user's log entries (pass the full list; entries outside
 *   the look-back window are the caller's concern, matching web
 *   `currentLogEntries` which is already scoped)
 * @param today 'YYYY-MM-DD'
 */
export function useReadingSuggestions(
  entries: StoredLogEntry[],
  today: string
): DisplayReadingSuggestion[] {
  const t = useT();
  const { locale } = useLocale();

  return useMemo(() => {
    const translator = createMobileTranslator(t, locale);
    const throughToday = entries.filter((e) => e.date <= today);
    const suggestions = getReadingSuggestions(entries, today);

    return withNewVerseCounts(throughToday, suggestions).map((suggestion) => ({
      startVerseId: suggestion.startVerseId,
      endVerseId: suggestion.endVerseId,
      passageLabel: Bible.displayVerseRange(suggestion.startVerseId, suggestion.endVerseId, locale),
      contextMessage: describeReadingSuggestion(suggestion.context, translator),
      newVerseCount: suggestion.newVerseCount,
    }));
  }, [entries, today, locale, t]);
}
