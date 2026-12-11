import type { Resources } from "@mybiblelog/shared";
import enErrors from "@mybiblelog/shared/dist/i18n/locales/en/errors.json";
import deErrors from "@mybiblelog/shared/dist/i18n/locales/de/errors.json";
import esErrors from "@mybiblelog/shared/dist/i18n/locales/es/errors.json";
import frErrors from "@mybiblelog/shared/dist/i18n/locales/fr/errors.json";
import koErrors from "@mybiblelog/shared/dist/i18n/locales/ko/errors.json";
import ptErrors from "@mybiblelog/shared/dist/i18n/locales/pt/errors.json";
import ukErrors from "@mybiblelog/shared/dist/i18n/locales/uk/errors.json";
import enReading from "@mybiblelog/shared/dist/i18n/locales/en/reading.json";
import deReading from "@mybiblelog/shared/dist/i18n/locales/de/reading.json";
import esReading from "@mybiblelog/shared/dist/i18n/locales/es/reading.json";
import frReading from "@mybiblelog/shared/dist/i18n/locales/fr/reading.json";
import koReading from "@mybiblelog/shared/dist/i18n/locales/ko/reading.json";
import ptReading from "@mybiblelog/shared/dist/i18n/locales/pt/reading.json";
import ukReading from "@mybiblelog/shared/dist/i18n/locales/uk/reading.json";

/**
 * API error messages and reading suggestions come from the web's shared
 * catalog (`shared/i18n/locales/<locale>/{errors,reading}.json`) instead of
 * being kept twice. Mobile still renders with i18n-js, so each message is
 * converted from ICU (`{email}`) to i18n-js (`%{email}`) and stored under the
 * flat key mobile has always used (`api_error_not_found`).
 *
 * TECH-DEBT(mobile-shared-i18n): only these two plural-free namespaces are
 * shared until mobile moves onto the ICU catalog itself.
 */
type ApiErrorCode = keyof Resources["errors"]["api_error"];
type ReadingSuggestionKey = keyof Resources["reading"]["reading_suggestion"];
export type SharedMessageKey =
  `api_error_${ApiErrorCode}` | `reading_suggestion_${ReadingSuggestionKey}`;

type Catalog = { errors: Resources["errors"]; reading: Resources["reading"] };

const catalogs = {
  en: { errors: enErrors, reading: enReading },
  de: { errors: deErrors, reading: deReading },
  es: { errors: esErrors, reading: esReading },
  fr: { errors: frErrors, reading: frReading },
  ko: { errors: koErrors, reading: koReading },
  pt: { errors: ptErrors, reading: ptReading },
  uk: { errors: ukErrors, reading: ukReading },
} satisfies Record<string, Catalog>;

/**
 * ICU → i18n-js for messages with plain `{name}` arguments only. A plural or
 * select would need an ICU runtime on device (see docs/i18n/overview.md,
 * "Mobile and the shared catalog"), so it throws rather than render wrongly.
 */
export function icuToI18nJs(message: string): string {
  // `''` is an escaped apostrophe; a lone `'` before syntax starts quoted text.
  const unescaped = message.split("''");
  if (/\{\s*\w+\s*,/.test(message) || unescaped.some((part) => /'[{}<>#]/.test(part))) {
    throw new Error(`Only plain {name} arguments can be shared with mobile: ${message}`);
  }
  return unescaped.map((part) => part.replace(/\{\s*(\w+)\s*\}/g, "%{$1}")).join("'");
}

function toTable({ errors, reading }: Catalog): Record<SharedMessageKey, string> {
  const table: Record<string, string> = {};
  for (const [code, message] of Object.entries(errors.api_error)) {
    table[`api_error_${code}`] = icuToI18nJs(message);
  }
  for (const [key, message] of Object.entries(reading.reading_suggestion)) {
    table[`reading_suggestion_${key}`] = icuToI18nJs(message);
  }
  return table as Record<SharedMessageKey, string>;
}

export const sharedMessages = Object.fromEntries(
  Object.entries(catalogs).map(([locale, catalog]) => [locale, toTable(catalog)])
) as Record<keyof typeof catalogs, Record<SharedMessageKey, string>>;
