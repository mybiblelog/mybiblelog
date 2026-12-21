/**
 * Framework-neutral translation port.
 *
 * Logic outside components (stores, helpers, shared code) accepts a
 * `Translator` instead of reaching for vue-i18n or i18n-js, so the same code
 * runs on web (vue-i18n), mobile (i18n-js) and a future React web app.
 *
 * Keys are the full dotted shared/i18n paths (`errors.api_error.not_found`);
 * an adapter maps them to whatever the runtime's catalog uses.
 */
export interface Translator {
  locale: string;
  /** Translate a key with optional named interpolation params. */
  t: (key: string, params?: Record<string, unknown>) => string;
  /**
   * Whether `key` has a message. Optional because not every runtime can tell;
   * callers that fall back to a generic message (e.g. an unknown API error
   * code) need it to avoid showing a raw key.
   */
  te?: (key: string) => boolean;
}

