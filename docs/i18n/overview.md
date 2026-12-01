# Internationalization (i18n) Overview

How My Bible Log stores UI strings, how the `$t` / `$terr` helpers resolve them, and where every kind of localized content lives. For the Crowdin sync workflow see [crowdin.md](crowdin.md); for the full new-locale checklist see [adding-a-locale.md](adding-a-locale.md).

## Source of truth

- **The repository is authoritative.** After you merge a pull request, [`web/i18n/locales/locales.ts`](../../web/i18n/locales/locales.ts), the per-locale component/page message files `web/i18n/locales/<locale>.json`, and `mobile/src/i18n/<locale>.ts` in git are what production builds use.
- **English is the source language** for new keys and copy. Translators work in Crowdin; after **`crowdin download`**, run **`i18n:import-crowdin`** and commit the updated TypeScript / JSON sources (unless your team commits the bundle JSON under `web/i18n/locales/crowdin/` instead — see [.gitignore](../../.gitignore)).
- **Local translation edits are normal.** You may add or fix non-English strings directly in `locales.ts` or `web/i18n/locales/<locale>.json` during development. Run **`i18n:export-crowdin`**, then **`crowdin upload translations`** to push those bundle files to Crowdin so the project stays in sync (see [crowdin.md](crowdin.md)).

Crowdin is a collaboration layer: it helps translators work in context, reuse translations, and review changes. It does not replace git as the system of record.

## `$t` and `$terr` behavior

The `$t` translation helper, provided by the i18n module, is used to translate messages.

Components and pages that have their own copy get `t` from [`useComponentI18n('<section>/<path>')`](../../web/app/composables/useComponentI18n.ts) instead of `useI18n()`. That `t` first looks for the key in the file's own messages (see [Component and page messages](#component-and-page-messages) below), then falls back to the **global** translations from [`web/i18n/locales/locales.ts`](../../web/i18n/locales/locales.ts) wired through [`web/i18n/i18n.config.ts`](../../web/i18n/i18n.config.ts). Components with no copy of their own just use `useI18n()`.

Global messages are bundled from `locales.ts` (`lazy: false`). Restart the Nuxt dev server if changes to that file do not hot-reload.

The `$terr` helper is a custom function that unwraps server errors. It is defined in [`web/app/plugins/translate-api.ts`](../../web/app/plugins/translate-api.ts).

## Where strings live in the repo

### Global (shared) messages

- **Path:** [`web/i18n/locales/locales.ts`](../../web/i18n/locales/locales.ts)
- **Contents:** Keys shared across the app (for example `api_error.*` used by `$terr`, `reading_suggestion.*`, `my_bible_log`, etc.).
- **Loading:** [`web/i18n/i18n.config.ts`](../../web/i18n/i18n.config.ts) passes all global messages from `locales.ts` via `vueI18n.messages` (`lazy: false`).

### Component and page messages

- **Path:** `web/i18n/locales/<locale>.json`, one file per locale (`en.json`, `de.json`, …).
- **Shape:** `{ "components": { "<path>": {…} }, "pages": { "<path>": {…} } }`, where `<path>` is the `.vue` file's path under `web/app/components/` or `web/app/pages/` without the extension (`log/LogEntry`, `about/[slug]`). This is the same shape as the `components` / `pages` sections of the Crowdin bundle.
- **Usage:** the file calls `useComponentI18n('components/log/LogEntry')` (or `'pages/…'`) and uses the returned `t` / `te` with short keys, e.g. `t('verse', count)`. For `<i18n-t>`, pass `scope="global" :keypath="scopedKey('intro_2')"`, since that component resolves keys itself rather than through `t`.
- **Why not SFC `<i18n>` blocks:** an inline block compiles every locale into the component's JS chunk, so every visitor downloaded all seven languages. The per-locale files are lazy-loaded by `@nuxtjs/i18n`, so the browser fetches only `/_i18n/<hash>/<locale>/messages.json` for the active locale (with the English fallback merged in). The hash changes whenever a locale file does, which is why that route is cached for a year (`experimental.httpCacheDuration` in `web/nuxt.config.ts`). `i18n:verify-keys` fails if an inline `<i18n>` block is added back.
- **Moving or renaming a `.vue` file:** rename its key in every locale file and update its `useComponentI18n(...)` argument. `i18n:verify-keys` reports a path that doesn't match its file, and messages no file uses.

### Mobile messages

- **Path:** `mobile/src/i18n/<locale>.ts`: one flat key → string table per locale, consumed by `i18n-js` ([`mobile/src/i18n/index.ts`](../../mobile/src/i18n/index.ts)).
- **Placeholders** use i18n-js syntax (`%{count}`), not vue-i18n's `{count}`.
- **Edit only `en.ts` by hand.** `i18n:import-crowdin-mobile` regenerates every other locale file using `en.ts` as the layout (key order, blank lines, whole-line `//` comments; block and trailing comments are dropped). Hand-made layout changes in those files are overwritten, so make translation fixes in Crowdin, or in the file and then run `i18n:export-crowdin-mobile` + `crowdin upload translations --config crowdin.mobile.yml`. Mobile has its own Crowdin flow ([crowdin.md](crowdin.md#two-flows-web-and-mobile)).
- Key parity is enforced by TypeScript (`satisfies Record<keyof typeof en, string>`), not by `i18n:verify-keys`.

### What is not in `web/i18n/locales/`

Other localized content still lives elsewhere, for example:

- Email templates under `api/services/email/email-templates/`
- Markdown under `web/content/<locale>/`
- Bible book names and related data in `shared/`
- Day.js locales in `shared/platform/date-helpers.ts`

Those are **not** the UI strings in `locales.ts` / `web/i18n/locales/<locale>.json`. For the full "new locale" checklist that covers all of these, see [adding-a-locale.md](adding-a-locale.md).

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
| [`web/i18n/i18n.config.ts`](../../web/i18n/i18n.config.ts) | Global messages from `locales.ts`, `vueI18n` fallback, `numberFormats` |
| [`web/i18n/locales/locales.ts`](../../web/i18n/locales/locales.ts) | Shared (global) messages per locale in TypeScript |
| `web/i18n/locales/<locale>.json` | Component and page messages, one file per locale, loaded only for the active locale |
| [`web/app/composables/useComponentI18n.ts`](../../web/app/composables/useComponentI18n.ts) | Scoped `t` / `te` for a component or page's messages |
| `mobile/src/i18n/<locale>.ts` | Mobile app messages (non-English files regenerated by `i18n:import-crowdin-mobile`) |
| `web/i18n/locales/crowdin/*.json` | Per-locale bundles for Crowdin CLI (`export-crowdin`, `upload sources` / `upload translations`, `download`; gitignored by default) |
| [`web/app/plugins/translate-api.ts`](../../web/app/plugins/translate-api.ts) | `$terr` → `api_error.*` keys |
| [`web/scripts/i18n/export-crowdin-locales.ts`](../../web/scripts/i18n/export-crowdin-locales.ts) | Repo (web, email) → `crowdin/*.json` |
| [`web/scripts/i18n/import-crowdin-locales.ts`](../../web/scripts/i18n/import-crowdin-locales.ts) | `crowdin/*.json` → `locales.ts` + email `strings.json` + `web/i18n/locales/<locale>.json` |
| [`web/scripts/i18n/export-crowdin-mobile.ts`](../../web/scripts/i18n/export-crowdin-mobile.ts) / [`import-crowdin-mobile.ts`](../../web/scripts/i18n/import-crowdin-mobile.ts) | `mobile/src/i18n/<locale>.ts` ↔ `crowdin/mobile/*.json` (flow: [`crowdin.mobile.yml`](../../crowdin.mobile.yml)) |
| [`web/scripts/i18n/verify-i18n-keys.ts`](../../web/scripts/i18n/verify-i18n-keys.ts) | CI-friendly check: key parity vs English for `locales.ts`, email strings, and component/page messages, plus `useComponentI18n` paths (no `crowdin/` required) |
