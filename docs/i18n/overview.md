# Internationalization (i18n) Overview

How My Bible Log stores UI strings, how the `$t` / `$terr` helpers resolve them, and where every kind of localized content lives. For the Crowdin sync workflow see [crowdin.md](crowdin.md); for the full new-locale checklist see [adding-a-locale.md](adding-a-locale.md).

## Source of truth

- **The repository is authoritative.** After you merge a pull request, `shared/i18n/locales/<locale>/*.json` and `mobile/src/i18n/<locale>.ts` in git are what production builds use.
- **English is the source language** for new keys and copy. Translators work in Crowdin, which maps straight onto `shared/i18n/locales/<locale>/*.json`: **`crowdin download`** writes the translations in place, ready to review and commit.
- **Local translation edits are normal.** You may add or fix non-English strings directly in `shared/i18n/locales/` during development, then run **`crowdin upload translations`** so the project stays in sync (see [crowdin.md](crowdin.md)).

Crowdin is a collaboration layer: it helps translators work in context, reuse translations, and review changes. It does not replace git as the system of record.

## `useTranslation` and `$terr`

### `useTranslation(ns, { keyPrefix })`

Every component gets `t` / `te` from [`useTranslation`](../../web/app/composables/useTranslation.ts) instead of `useI18n()` (lint enforces this; see [Guardrails](#guardrails)): `const { t } = useTranslation('layout', { keyPrefix: 'appDialog' })`, then `t('ok')` reads `layout.appDialog.ok`. Members `useTranslation` doesn't return (`n`, `d`, `locales`, `setLocale`) come from its `i18n` escape hatch, the global composer, so number formats such as `n(x, 'grouped')` are always defined. Plurals pass the count as a `count` param (`t('verse', { count })`; see [Message syntax](#message-syntax-icu-messageformat)). Generic words come from a second call, `const { t: tc } = useTranslation('common')` (`tb` for `bible`, `ta` for `auth`). Put a word in `common`, `bible` or `auth` only when every place that uses it means the same thing; a word that reads the same in English but means something else in context (a stat label vs. a nav link) stays in its feature namespace, so translators can render each meaning differently. The call and return shape copy react-i18next's `useTranslation`, so a component ported to React changes only its import. For rich text with slots, use `<i18n-trans :t="t" i18n-key="intro" tag="p">` (react-i18next's `<Trans>`), which resolves the key through that `t`.

`npm run -w web i18n:check-usage` statically resolves every key passed to these bindings (and full keys passed to `$t`) against the English JSON, and fails on unknown keys, on dynamic keys missing from [`web/scripts/i18n/dynamic-keys.json`](../../web/scripts/i18n/dynamic-keys.json), and (with `--strict`, as CI runs it) on unused keys.

The `$terr` helper is a custom function that unwraps server errors. It is defined in [`web/app/plugins/translate-api.ts`](../../web/app/plugins/translate-api.ts).

## Where strings live in the repo

### Global (shared) messages

- **Path:** `shared/i18n/locales/<locale>/<namespace>.json` (`common`, `errors`, `reading`, …), one folder per locale with the same files and key tree as `en/`.
- **Why in `shared/` as plain JSON:** the files don't depend on vue-i18n, so the API, the mobile app, and a future React web app can read the same catalog. Their type (`Resources` in [`shared/i18n/resources.ts`](../../shared/i18n/resources.ts)) is derived from the English files rather than hand-kept.
- **Loading:** each locale is loaded on demand. `@nuxtjs/i18n` calls the loader `web/i18n/locales/<code>.ts`, which returns `loadLocaleMessages(code)` at runtime on the server, and the browser fetches only the active locale (plus the English fallback) from `/_i18n/<hash>/<locale>/messages.json`. The loaders return runtime data rather than pointing at JSON files so the module never precompiles the messages. The route's HTTP cache stays at the module's short default because its hash covers the loader files, not the JSON they import.

### Message syntax: ICU MessageFormat

Every namespace except `email` is written in [ICU MessageFormat](https://unicode-org.github.io/icu/userguide/format_parse/messages/), compiled at runtime by [`web/i18n/icu-message-compiler.ts`](../../web/i18n/icu-message-compiler.ts) (`intl-messageformat`), vue-i18n's `messageCompiler`.

- **Why ICU:** react-i18next (through i18next-icu), Crowdin's ICU editor and formatjs all read it, so the catalog isn't tied to vue-i18n. Its plurals use the CLDR categories from `Intl.PluralRules` (`one`/`few`/`many`/`other`), so no locale needs a hand-written plural rule.
- **Placeholders:** `{name}`. Plurals select on a `count` param: `{count, plural, one {{count} verse} other {{count} verses}}`, called as `t('verse_count', { count })`. A branch may show a different, pre-formatted param (`{count, plural, one {{n} book} other {{n} books}}` with `{ count, n: formatted }`). A locale with one plural form (Korean) writes plain text.
- **Numbers in `{name}` render as given** (`2026`, not `2,026`): the compiler passes them as strings so years and IDs aren't regrouped by locale. Format numbers at the call site (`n(x, 'grouped')`), or use `{x, number}` deliberately. i18next-icu would group a raw number of 1000 or more, so pre-formatting is also what keeps a React port's output the same.
- **Portability is tested, not assumed.** [`web/test/i18n/i18next-parity.test.ts`](../../web/test/i18n/i18next-parity.test.ts) loads every UI namespace of every locale into i18next + i18next-icu (what react-i18next renders with) and into vue-i18n with this compiler, and requires identical output for every message, plurals at 0/1/2/5/11/21 included. It runs with the web unit tests in CI.
- **Escaping:** a `|` is plain text. An apostrophe starts quoted text only before `{`, `}`, `<`, `>`, `'` (or `#` in a plural), so `d''{name}` renders `d'Anne`; in a plural branch `#` prints the count and `'#'` prints a literal `#`.
- `npm run -w web i18n:verify-keys` parses every message and fails on invalid syntax, on displayed placeholders that differ from English, and on plurals missing `other` or a category the locale needs for whole numbers.

### Feature namespaces

- **Grouped by feature, not by component.** A component's strings live under its keyPrefix in its feature namespace (`log.logEntriesQueryManager.*`, `settings.settingsEmailPage.*`). Strings a parent and child, or two sibling pages, show with the same meaning use one key (`feedback.form.*`, `common.view_options.*`).
- **Why not SFC `<i18n>` blocks:** an inline block compiles every locale into the component's JS chunk, so every visitor would download all seven languages, and the strings would be tied to vue-i18n's SFC loader. As plain JSON, each locale loads on demand, and the same catalog works for mobile and a future React app.

### Email strings

- **Path:** `shared/i18n/locales/<locale>/email.json`, so Crowdin translates email copy alongside the web namespaces. [`shared/i18n/email.ts`](../../shared/i18n/email.ts) loads them for the API; they are not part of the web `Resources` or the browser bundle.
- **Placeholders** stay `{{name}}`, the API templates' own substitution syntax, so the API reads the files as plain strings with no ICU runtime. That is why `email.json` is excluded from ICU; `i18n:verify-keys` checks its `{{name}}` placeholders instead.

### Mobile messages

- **Path:** `mobile/src/i18n/<locale>.ts`: one flat key → string table per locale, consumed by `i18n-js` ([`mobile/src/i18n/index.ts`](../../mobile/src/i18n/index.ts)).
- **Placeholders** use i18n-js syntax (`%{count}`), not ICU's `{count}`.
- **API errors and reading suggestions are not in these tables.** [`mobile/src/i18n/sharedMessages.ts`](../../mobile/src/i18n/sharedMessages.ts) builds `api_error_*` and `reading_suggestion_*` from `shared/i18n` (`errors`, `reading`) at load, so they are translated once, in the web Crowdin flow. Only `api_error_network_error`, a client-side code, stays in the mobile tables.
- **Edit only `en.ts` by hand.** `i18n:import-crowdin-mobile` regenerates every other locale file using `en.ts` as the layout (key order, blank lines, whole-line `//` comments; block and trailing comments are dropped). Hand-made layout changes in those files are overwritten, so make translation fixes in Crowdin, or in the file and then run `i18n:export-crowdin-mobile` + `crowdin upload translations --config crowdin.mobile.yml`. Mobile has its own Crowdin flow ([crowdin.md](crowdin.md#two-flows-web-and-mobile)).
- Key parity is enforced by TypeScript (`satisfies Record<keyof typeof en, string>`), not by `i18n:verify-keys`.

### Mobile and the shared catalog

Mobile stays on i18n-js and shares only the namespaces whose messages have no plurals (`errors`, `reading`), converted from ICU `{name}` to `%{name}`; the converter refuses anything else. The reasons:

- **An ICU runtime on device is unverified.** Rendering ICU plurals needs `Intl.PluralRules` (or `intl-messageformat` plus a polyfill). Hermes' `Intl` coverage depends on its version and platform: formatjs lists `PluralRules` as native in current Hermes but recommends `@formatjs/intl-pluralrules` (with `polyfill-force` on Android, where feature detection is slow) for older ones. This repo's Hermes (from React Native 0.88 / Expo 58) hasn't been checked on a device, and the Jest environment runs Node's `Intl`, so it can't answer the question.
- **Cost of the alternative.** Generating every mobile table from shared JSON would still mean converting ICU plurals into i18n-js's `_one`/`_other` keys and maintaining that converter; the two catalogs also mostly hold different screens' copy, so little would be deduplicated.
- **What is shared is what both apps show.** The API error and reading-suggestion strings are the only copy the two apps have in common; the rest of each catalog is its own screens.

The full move (react-i18next + i18next-icu over the shared namespaces) is tracked as `mobile-shared-i18n` in [tech-debt.md](../tech-debt.md).

### Localized content outside the UI catalog

Other localized content lives elsewhere:

- Email template markup under `api/services/email/email-templates/` (their strings are the `email` namespace, above)
- Markdown under `web/content/<locale>/`
- Bible book names and related data in `shared/`
- Day.js locales in `shared/platform/date-helpers.ts`

Those are **not** the UI strings in `shared/i18n`. For the full "new locale" checklist that covers all of these, see [adding-a-locale.md](adding-a-locale.md).

## Guardrails

- **Lint** ([`web/eslint.config.mjs`](../../web/eslint.config.mjs), `mbl/web/i18n`): `<i18n>` blocks in `.vue` files and `useI18n()` anywhere under `web/app` fail, except in the two adapters, `useTranslation.ts` and `helpers/translator.ts`. Stores can't touch `$i18n`; they translate through a `Translator`. Either would tie strings or components back to vue-i18n.
- **CI** (`web-ci.yml`): `i18n:verify-keys` (catalog parity and ICU validity), `i18n:check-usage --strict` (every key used resolves, every key resolves to a use) and the i18next parity test.

## Supported locales and language tags

[`shared/platform/i18n.ts`](../../shared/platform/i18n.ts) only stores a locale's **code** and display **name** — it does not store a BCP 47 language tag. Nothing in the codebase reads a per-locale tag: hreflang links are generated by [`web/app/composables/useContentSeo.ts`](../../web/app/composables/useContentSeo.ts) from the bare codes in `runtimeConfig.public.locales`, not from a dialect-specific tag, and `@nuxtjs/i18n` v10's own SEO features (which take an optional `language` field on each locale object) aren't configured either.

That means the exact dialect behind each code lives only here, as documentation. Anyone adding UI copy, Bible-translation defaults, email content, or date/number formatting for a locale should use the matching tag below rather than guessing a country:

| Code | Language | Tag | Dialect |
|------|----------|-----|---------|
| `en` | English | `en-US` | American English |
| `de` | Deutsch | `de-DE` | Standard German (Germany) |
| `es` | Español | `es-419` | Latin American Spanish — **not** `es-ES` (Spain) |
| `fr` | Français | `fr-FR` | Standard French (France) |
| `ko` | 한국어 | `ko-KR` | Korean (South Korea) |
| `pt` | Português | `pt-BR` | Brazilian Portuguese — **not** `pt-PT` (Portugal) |
| `uk` | українська | `uk-UA` | Ukrainian (Ukraine) |

If a future feature needs a real BCP 47 tag at runtime (a `language` field for `@nuxtjs/i18n`'s SEO features, for example), source it from this table so `es` and `pt` don't regress to the European dialect.

## Related files

| File | Role |
|------|------|
| [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts) | Supported locale codes and display names (see [Supported locales and language tags](#supported-locales-and-language-tags) above for the BCP 47 tag behind each code — not stored in code) |
| [`web/i18n/i18n.config.ts`](../../web/i18n/i18n.config.ts) | `vueI18n` fallback, `numberFormats`, the ICU `messageCompiler` |
| [`web/i18n/icu-message-compiler.ts`](../../web/i18n/icu-message-compiler.ts) | Compiles ICU messages with `intl-messageformat`, cached per locale and message |
| `shared/i18n/locales/<locale>/*.json` | Shared (global) messages, one file per namespace |
| `web/i18n/locales/<code>.ts` | Per-locale loaders that return `loadLocaleMessages(code)` |
| `mobile/src/i18n/<locale>.ts` | Mobile app messages (non-English files regenerated by `i18n:import-crowdin-mobile`) |
| [`crowdin.yml`](../../crowdin.yml) | Crowdin CLI mapping: `shared/i18n/locales/en/*.json` ↔ `shared/i18n/locales/<locale>/` |
| [`web/app/plugins/translate-api.ts`](../../web/app/plugins/translate-api.ts) | `$terr` → `api_error.*` keys |
| [`web/scripts/i18n/export-crowdin-mobile.ts`](../../web/scripts/i18n/export-crowdin-mobile.ts) / [`import-crowdin-mobile.ts`](../../web/scripts/i18n/import-crowdin-mobile.ts) | `mobile/src/i18n/<locale>.ts` ↔ `crowdin/mobile/*.json` (flow: [`crowdin.mobile.yml`](../../crowdin.mobile.yml)) |
| [`web/scripts/i18n/verify-i18n-keys.ts`](../../web/scripts/i18n/verify-i18n-keys.ts) | CI check: every locale has English's namespace files and keys, valid ICU, matching placeholders, the plural categories it needs, and no empty messages |
| [`web/scripts/i18n/check-key-usage.ts`](../../web/scripts/i18n/check-key-usage.ts) | CI check: every `t` / `$t` key resolves in English, dynamic keys are allowlisted in `dynamic-keys.json`, no key is unused |
