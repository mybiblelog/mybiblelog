# Adding a New Locale

A single checklist for introducing a **new** locale code (e.g. `ja`). English (`en`) is the source for keys and file layout. Do this in **addition** to enabling the language in Crowdin (see [crowdin.md](crowdin.md)).

Steps 1–5 cover the JSON UI strings (the bulk of Crowdin's work); steps 6+ cover the rest of the product (Bible data, email, marketing content, PDFs, sitemap).

## 1. Shared locale list and types

**[`shared/platform/i18n.ts`](../../shared/platform/i18n.ts)**

- Add the code to the `LocaleCode` union type.
- Insert `{ code, name }` into the `locales` array after `en`, in alphabetical order by `code`. See the comment in that file: English is the only locale not sorted with the rest.
- Add a row to the [dialect table in overview.md](overview.md#supported-locales-and-language-tags) recording the BCP 47 tag this code represents (e.g. a Latin American vs. European variant). Nothing in the code reads this tag today, but it keeps future localization work — Crowdin target language, Bible translation defaults, date formatting — pointed at the correct dialect.

## 2. Nuxt i18n module

Add `web/i18n/locales/<code>.ts`, a copy of an existing loader with the code changed. `numberFormats` in [`web/i18n/i18n.config.ts`](../../web/i18n/i18n.config.ts) is built from the shared locale list, so it needs no edit.

## 3. Shared messages (JSON)

Copy `shared/i18n/locales/en/` to `shared/i18n/locales/<code>/` (values may stay English until Crowdin fills them; `crowdin download` then writes the translations into that folder). In the copied `index.ts`, add `satisfies Resources` as the other non-English locales do, and add the locale to the `loaders` map in [`shared/i18n/index.ts`](../../shared/i18n/index.ts) (the type-checker flags it if you forget).

## 4. Mobile

Add `mobile/src/i18n/<code>.ts` (copy an existing non-English file; values may be English until Crowdin fills them, then **import-crowdin-mobile** regenerates it), then register it in `mobileLocales` and the `I18n` table in [`mobile/src/i18n/index.ts`](../../mobile/src/i18n/index.ts), add its `errors`/`reading` imports to [`mobile/src/i18n/sharedMessages.ts`](../../mobile/src/i18n/sharedMessages.ts) (API errors and reading suggestions come from `shared/i18n`), and add a label in the language settings screen. `i18n:export-crowdin-mobile` fails if the file is missing.

## 5. Crowdin

- **Crowdin project:** Add the new target language in Crowdin. [`crowdin.yml`](../../crowdin.yml) maps every locale to `shared/i18n/locales/<code>/`, so no config change is needed unless Crowdin's two-letter code differs from the app's (see the `pt-BR` mapping there).
- **Sync:** `crowdin upload translations` if you filled any strings locally, then `crowdin download` once translators are done (see [crowdin.md](crowdin.md#typical-cli-workflow)). Mobile has its own flow, `i18n:export-crowdin-mobile` / `i18n:import-crowdin-mobile` (see [crowdin.md](crowdin.md#two-flows-web-and-mobile)).

## 6. Key parity check

Run `npm run -w web i18n:verify-keys` ([`web/scripts/i18n/verify-i18n-keys.ts`](../../web/scripts/i18n/verify-i18n-keys.ts)). It checks that every non-default locale has English's namespace files, leaf keys and placeholder names in `shared/i18n/locales/<locale>/*.json`, with no empty messages (locale list from [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts)).

## 7. Relative dates (dayjs)

**[`shared/platform/date-helpers.ts`](../../shared/platform/date-helpers.ts)** — For localized strings from `displayTimeSince` / `displayDaysSince`, add `import 'dayjs/locale/<tag>'` using the module name that exists under `dayjs/locale` (often the same as the app locale code; confirm in `node_modules/dayjs/locale` if unsure).

## 8. Bible versions, defaults, and book names

1. **[`shared/bible/apps.ts`](../../shared/bible/apps.ts)** — If readers need a translation not already in `BibleVersions`, add it and wire it through `BlueLetterBibleVersions`, `BibleGatewayVersions`, and `BibleComTranslationLanguages`. Set **`defaultLocaleBibleVersions[<code>]`** to the default translation for that locale (required for typings and new-user defaults). See [Bible Integrations](../bible-integrations.md).
2. **[`web/app/pages/settings/reading.vue`](../../web/app/pages/settings/reading.vue)** and **[`web/app/components/forms/settings/PreferredBibleVersionForm.vue`](../../web/app/components/forms/settings/PreferredBibleVersionForm.vue)** — Add a label for each relevant `BibleVersions` key in `bibleVersionNames` (both files define the same map).
3. **[`shared/bible/static/bible-books.ts`](../../shared/bible/static/bible-books.ts)** — Every book's `locales` object needs an entry for the new code (`name` and `abbreviations`). Large updates are typically done with careful manual edits (or a throwaway script).

## 9. Email

Copying `shared/i18n/locales/en/` in step 3 already added `email.json` (`daily_reminder`, `email_update`, `email_verification`, `password_reset`); keep its `{{name}}` placeholders as they are. [`shared/i18n/email.ts`](../../shared/i18n/email.ts) loads it for the API and derives the `EmailStrings` type from English; add the locale to its map (the type-checker flags it if you forget). Templates read strings through [`api/services/email/locales/content.ts`](../../api/services/email/locales/content.ts), so no per-template edits are needed.

## 10. Nuxt Content (marketing / docs routes)

**`web/content/<code>/`** — Mirror the structure of [`web/content/en/`](../../web/content/en): at minimum `index.md`, `faq.md`, `contribute.md`, files under `about/` (feature docs, how-tos, `overview.md`), and `policy/terms.md` & `policy/privacy.md`. These back localized routes such as `/<code>/faq`, `/<code>/about/...`, and `/<code>/policy/...`. Update the "current languages" list in `contribute.md` if you maintain it.

## 11. Printable reading tracker

1. Add a PDF under **`web/public/downloads/`** (stable filename).
2. For [`printable-bible-reading-tracker.vue`](../../web/app/pages/resources/printable-bible-reading-tracker.vue), set `resourcesPrintableBibleReadingTrackerPage.content.download_pdf_href` in `shared/i18n/locales/<code>/content.json` to the new PDF's `/downloads/...` URL.
3. Append the PDF path to the static URL list in [`api/http/routes/sitemap.ts`](../../api/http/routes/sitemap.ts).

## 12. Optional: sitemap regression test

**[`api/test/sitemap.test.ts`](../../api/test/sitemap.test.ts)** — Assert the sitemap contains `/<code>/` (or another route) if you want regression coverage.

## 13. Verify

After **`shared/`** changes, run **`npm run heroku-prebuild`** (or `npm run build -w shared` and reinstall workspaces) before starting the dev servers (`npm run dev:api`, `npm run dev:web`) so `api` and `web` pick up the rebuilt `@mybiblelog/shared` package.

```bash
npm run heroku-prebuild   # if shared package changed
npm run -w web build
npm run -w web i18n:verify-keys
```
