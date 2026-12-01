import { defaultLocale } from '@mybiblelog/shared';

type MessageScope = `${'components' | 'pages'}/${string}`;

/**
 * Component- and page-specific messages live in the per-locale files
 * `web/i18n/locales/<locale>.json` rather than in SFC `<i18n>` blocks, so a
 * visitor downloads only their own language (plus the English fallback)
 * instead of all seven bundled into every component. They sit in the global
 * catalog under `components["<path>"]` / `pages["<path>"]`, keyed by the
 * file's path under `app/components` or `app/pages`.
 *
 * Pass that path, e.g. `useComponentI18n('components/log/LogEntry')`. The
 * returned `t` / `te` look up a key in the file's own messages first and fall
 * back to the global ones (`api_error.*`, ...), matching how a local SFC scope
 * behaved. `i18n:verify-keys` checks the path matches the calling file.
 *
 * For `<i18n-t>`, use `scope="global" :keypath="scopedKey('...')"`: it
 * resolves keys itself, against the parent component's scope by default.
 */
export function useComponentI18n(scope: MessageScope) {
  const i18n = useI18n({ useScope: 'global' });

  const slash = scope.indexOf('/');
  // Bracket-quote the path: page paths like `about/[slug]` would otherwise be
  // read as vue-i18n list syntax.
  const base = `${scope.slice(0, slash)}[${JSON.stringify(scope.slice(slash + 1))}]`;
  const scopedKey = (key: string) => `${base}.${key}`;

  const resolveKey = (key: string) => {
    const scoped = scopedKey(key);
    return i18n.te(scoped) || i18n.te(scoped, defaultLocale) ? scoped : key;
  };

  const t = ((key: string, ...args: unknown[]) =>
    (i18n.t as (...a: unknown[]) => string)(resolveKey(key), ...args)) as typeof i18n.t;

  const te = ((key: string, locale?: Parameters<typeof i18n.te>[1]) =>
    i18n.te(scopedKey(key), locale) || i18n.te(key, locale)) as typeof i18n.te;

  return { ...i18n, t, te, scopedKey };
}
