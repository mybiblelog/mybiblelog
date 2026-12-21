import type { LocaleCode } from '../platform/i18n.ts';
import type { Resources } from './resources.ts';

export { namespaces, type Namespace, type Resources } from './resources.ts';

/**
 * One literal dynamic import per locale, so bundlers can split each locale into
 * its own chunk and Metro (which rejects computed import paths) can still parse
 * this file.
 */
const loaders: Record<LocaleCode, () => Promise<{ default: Resources }>> = {
  en: () => import('./locales/en/index.ts'),
  de: () => import('./locales/de/index.ts'),
  es: () => import('./locales/es/index.ts'),
  fr: () => import('./locales/fr/index.ts'),
  ko: () => import('./locales/ko/index.ts'),
  pt: () => import('./locales/pt/index.ts'),
  uk: () => import('./locales/uk/index.ts'),
};

/** Loads one locale's messages, keyed by namespace (`{ common, errors, ... }`). */
export async function loadLocaleMessages(locale: LocaleCode): Promise<Resources> {
  return (await loaders[locale]()).default;
}
