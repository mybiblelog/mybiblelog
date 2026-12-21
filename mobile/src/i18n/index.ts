import { I18n } from "i18n-js";
import * as Localization from "expo-localization";
import { type LocaleCode, defaultLocale } from "@mybiblelog/shared";
import { en } from "./en";
import { de } from "./de";
import { es } from "./es";
import { fr } from "./fr";
import { ko } from "./ko";
import { pt } from "./pt";
import { uk } from "./uk";
import { type SharedMessageKey, sharedMessages } from "./sharedMessages";

export type TranslationKey = keyof typeof en | SharedMessageKey;

/**
 * Locales the mobile app ships translation tables for. Tied to the shared
 * `LocaleCode` union via `satisfies`, so each entry must be a valid shared
 * locale. Expanding this set requires adding the matching table above (and a
 * label in the language settings screen). Mirrors all locales listed in the
 * shared `i18n.ts`.
 */
export const mobileLocales = [
  "en",
  "de",
  "es",
  "fr",
  "ko",
  "pt",
  "uk",
] as const satisfies readonly LocaleCode[];

export type MobileLocale = (typeof mobileLocales)[number];

export const fallbackLocale: MobileLocale = defaultLocale as MobileLocale;

export function isSupportedLocale(value: unknown): value is MobileLocale {
  return typeof value === "string" && (mobileLocales as readonly string[]).includes(value);
}

/**
 * The device's preferred UI language, narrowed to a locale the app ships
 * translations for (falling back to {@link fallbackLocale}). Matches on the
 * base `languageCode` (e.g. `de`) rather than the full tag (e.g. `de-DE`).
 */
export function getDevicePreferredLocale(): MobileLocale {
  const languageCode = Localization.getLocales()[0]?.languageCode;
  return isSupportedLocale(languageCode) ? languageCode : fallbackLocale;
}

export const i18n = new I18n({
  en: { ...sharedMessages.en, ...en },
  de: { ...sharedMessages.de, ...de },
  es: { ...sharedMessages.es, ...es },
  fr: { ...sharedMessages.fr, ...fr },
  ko: { ...sharedMessages.ko, ...ko },
  pt: { ...sharedMessages.pt, ...pt },
  uk: { ...sharedMessages.uk, ...uk },
});

i18n.enableFallback = true;
i18n.defaultLocale = "en";
i18n.locale = getDevicePreferredLocale();

export function t(key: TranslationKey, options?: Record<string, unknown>) {
  return i18n.t(key, options);
}
