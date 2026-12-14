import { isRef, type Ref } from 'vue';
import { defaultLocale, isValidLocaleCode, type LocaleCode, type Translator } from '@mybiblelog/shared';

/** The parts of a vue-i18n composer (or `nuxtApp.$i18n`) a Translator needs. */
export type I18nLike = {
  locale: Ref<string> | string;
  t: (key: string, params?: Record<string, unknown>) => string;
  // `never`: vue-i18n types its locale parameter as a narrower union.
  te?: (key: string, locale?: never) => boolean;
};

/**
 * Adapts vue-i18n to the framework-neutral `Translator` port, so stores,
 * helpers and shared code never touch vue-i18n directly. `ns` / `keyPrefix`
 * scope the keys the same way `useTranslation` does; without them keys are
 * full global paths (`errors.api_error.not_found`).
 */
export function createTranslator(
  i18n: I18nLike,
  { ns, keyPrefix }: { ns?: string; keyPrefix?: string } = {},
): Translator {
  const base = [ns, keyPrefix].filter(Boolean).join('.');
  const resolve = (key: string) => (base ? `${base}.${key}` : key);
  return {
    get locale() {
      return isRef(i18n.locale) ? i18n.locale.value : i18n.locale;
    },
    t: (key, params) => i18n.t(resolve(key), params ?? {}),
    // Mirror `t`'s fallback: a key only English has still translates.
    te: (key) => {
      const te = i18n.te as ((key: string, locale?: string) => boolean) | undefined;
      return !te || te(resolve(key)) || te(resolve(key), defaultLocale);
    },
  };
}

/** A Translator over the app's global vue-i18n scope. */
export function useTranslator(options?: { ns?: string; keyPrefix?: string }): Translator {
  return createTranslator(useI18n({ useScope: 'global' }) as unknown as I18nLike, options);
}

/** The active UI locale, for code that runs outside a component's setup. */
export function getActiveLocale(): LocaleCode {
  const i18n = useNuxtApp().$i18n as unknown as { locale?: Ref<string> } | undefined;
  const locale = i18n?.locale?.value;
  return locale && isValidLocaleCode(locale) ? locale : defaultLocale;
}
