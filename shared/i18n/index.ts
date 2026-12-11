import type { LocaleCode } from '../platform/i18n.js';
import type { Resources } from './resources.js';

export { namespaces, type Namespace, type Resources } from './resources.js';

/**
 * One literal dynamic import per locale, so bundlers can split each locale into
 * its own chunk and Metro (which rejects computed import paths) can still parse
 * this file.
 */
const loaders: Record<LocaleCode, () => Promise<{ default: Resources }>> = {
  en: () => import('./locales/en/index.js'),
  de: () => import('./locales/de/index.js'),
  es: () => import('./locales/es/index.js'),
  fr: () => import('./locales/fr/index.js'),
  ko: () => import('./locales/ko/index.js'),
  pt: () => import('./locales/pt/index.js'),
  uk: () => import('./locales/uk/index.js'),
};

/** Loads one locale's messages, keyed by namespace (`{ common, errors, ... }`). */
export async function loadLocaleMessages(locale: LocaleCode): Promise<Resources> {
  return (await loaders[locale]()).default;
}
