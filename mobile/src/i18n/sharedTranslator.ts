import { apiErrorKey, type Translator } from "@mybiblelog/shared";
import type { TranslationKey } from "@/src/i18n";
import { API_ERROR_MESSAGE_KEYS } from "./apiErrorKeys";

/**
 * Shared dotted keys (shared/i18n paths) that shared code translates through a
 * `Translator`, mapped to this app's flat i18n-js keys. An explicit table
 * rather than string munging, so a renamed key on either side is a type error
 * or a failing test instead of a silent raw key.
 */
export const SHARED_TO_MOBILE_KEYS: Readonly<Record<string, TranslationKey>> = {
  "reading.reading_suggestion.new_testament": "reading_suggestion_new_testament",
  "reading.reading_suggestion.old_testament": "reading_suggestion_old_testament",
  "reading.reading_suggestion.wisdom": "reading_suggestion_wisdom",
  "reading.reading_suggestion.date_you_read_passage": "reading_suggestion_date_you_read_passage",
  ...Object.fromEntries(
    Object.entries(API_ERROR_MESSAGE_KEYS).map(([code, key]) => [apiErrorKey(code), key])
  ),
};

type TFn = (key: TranslationKey, options?: Record<string, unknown>) => string;

/**
 * Adapts `useT()` to shared's framework-neutral `Translator`. Keys with no
 * mobile message report `te() === false`, and `t()` returns the shared key.
 */
export function createMobileTranslator(t: TFn, locale: string): Translator {
  return {
    locale,
    t: (key, params) => {
      const mobileKey = SHARED_TO_MOBILE_KEYS[key];
      return mobileKey ? t(mobileKey, params) : key;
    },
    te: (key) => key in SHARED_TO_MOBILE_KEYS,
  };
}
