// Loaded by @nuxtjs/i18n as the Vue I18n config. The module resolves this from
// its `restructureDir` (default `i18n/`), so the file must live here — not under
// app/. Messages are not set here: each locale is loaded on demand from
// shared/i18n through the loaders in ./locales/<code>.ts (see nuxt.config.ts).
import { getLocaleCodes, type LocaleCode } from '@mybiblelog/shared';
import { icuMessageCompiler } from './icu-message-compiler';

const numberFormats = {
  decimal: { style: 'decimal' as const, minimumFractionDigits: 0, maximumFractionDigits: 2 },
  percent: { style: 'percent' as const, minimumFractionDigits: 0, maximumFractionDigits: 2 },
  grouped: { style: 'decimal' as const, useGrouping: true, minimumFractionDigits: 0, maximumFractionDigits: 0 },
};

export default defineI18nConfig(() => ({
  // ICU MessageFormat; CLDR plural rules come from Intl, so no per-locale rules here.
  messageCompiler: icuMessageCompiler,
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  silentFallbackWarn: true,
  numberFormats: Object.fromEntries(getLocaleCodes().map(code => [code, numberFormats])) as Record<LocaleCode, typeof numberFormats>,
}));
