import { defaultLocale, type Namespace } from '@mybiblelog/shared';

type Params = Record<string, unknown>;

/** A translate function bound to one namespace (and optional key prefix). */
export type TFunction = {
  /** Plurals select on the `count` param: `t('verse', { count })` (ICU `{count, plural, …}`). */
  (key: string, params?: Params): string;
  /** The full global keypath for `key`; used by `<i18n-trans>` and dynamic lookups. */
  resolveKey: (key: string) => string;
};

/**
 * Components translate through this instead of `useI18n()`. Its call and
 * return shape copy react-i18next's `useTranslation(ns, { keyPrefix })` on
 * purpose: messages live in framework-neutral `shared/i18n` namespaces, so
 * porting a component to React should change only this import. Generic words
 * come from a second call, e.g. `const { t: tc } = useTranslation('common')`.
 *
 * It reads the global vue-i18n scope, so it works the same during SSR, on the
 * client, and inside composables called from `setup()`. `i18n` is the escape
 * hatch for `n()`, `d()` and locale lists.
 */
export function useTranslation(ns: Namespace, options: { keyPrefix?: string } = {}) {
  const i18n = useI18n({ useScope: 'global' });
  const base = options.keyPrefix ? `${ns}.${options.keyPrefix}.` : `${ns}.`;
  const resolveKey = (key: string) => base + key;

  const t = ((key: string, params?: Params) =>
    (i18n.t as (key: string, params: Params) => string)(resolveKey(key), params ?? {})) as TFunction;
  t.resolveKey = resolveKey;

  // `te` also accepts keys only the fallback locale has, because `t` falls back
  // to them too.
  const te = (key: string): boolean =>
    i18n.te(resolveKey(key)) || i18n.te(resolveKey(key), defaultLocale);

  return { t, te, locale: i18n.locale, i18n };
}
