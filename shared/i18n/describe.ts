import Bible from '../bible/index.js';
import { displayDaysSince } from '../platform/date-helpers.js';
import type { ReadingSuggestionContext } from '../insights/reading-suggestions.js';
import type { ApiErrorDetail } from '../platform/api-error.js';
import type { Translator } from '../platform/translator.js';

export const apiErrorKey = (code: string): string => `errors.api_error.${code}`;

/**
 * Translates an API error detail. Returns `null` when the translator can tell
 * the code has no message, so the caller picks the fallback. The raw `field`
 * is never interpolated: it is an API field name, not user-facing text.
 */
export function translateApiError(
  detail: ApiErrorDetail,
  translator: Translator,
  params: Record<string, unknown> = {},
): string | null {
  const key = apiErrorKey(detail.code);
  if (translator.te && !translator.te(key)) {
    return null;
  }
  return translator.t(key, { ...detail.properties, ...params });
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Why a passage is suggested, e.g. "Yesterday you read Genesis 1". */
export function describeReadingSuggestion(context: ReadingSuggestionContext, translator: Translator): string {
  const { locale } = translator;
  if (context.kind === 'continue') {
    return capitalize(translator.t('reading.reading_suggestion.date_you_read_passage', {
      display_date: displayDaysSince(context.lastRead.date, locale),
      passage: Bible.displayVerseRange(context.lastRead.startVerseId, context.lastRead.endVerseId, locale),
    }));
  }
  switch (context.path) {
  case 'nt': return translator.t('reading.reading_suggestion.new_testament');
  case 'ot': return translator.t('reading.reading_suggestion.old_testament');
  case 'wisdom': return translator.t('reading.reading_suggestion.wisdom');
  }
}
