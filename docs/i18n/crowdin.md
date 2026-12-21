# Managing translations with Crowdin

How maintainers **add keys**, **sync translations**, and keep the repo and Crowdin in step. For how strings are stored and resolved in the app, see [overview.md](overview.md); for introducing a brand-new locale, see [adding-a-locale.md](adding-a-locale.md).

## Adding or changing strings (developers)

1. **Edit English only** when introducing a new key or changing source copy:
   - Web and email: `shared/i18n/locales/en/<namespace>.json`. Add the same key to the other locales' files (an English value is fine until Crowdin fills it) so `i18n:verify-keys` passes.
   - Mobile: [`mobile/src/i18n/en.ts`](../../mobile/src/i18n/en.ts). Add the same key to the other locale files (English placeholder values are fine) so TypeScript passes; `i18n:import-crowdin-mobile` overwrites them with Crowdin's translations
2. Write web messages in ICU MessageFormat ([overview.md](overview.md#message-syntax-icu-messageformat)): `{email}` placeholders, `{count, plural, one {…} other {…}}` plurals. Keep placeholders exactly as English has them; `email.json` uses `{{name}}`, mobile i18n-js `%{count}`. `i18n:verify-keys` fails on invalid ICU, on placeholder names that differ from English, and on plurals missing a category the locale needs.
3. Run **`npm run -w web i18n:verify-keys`** and **`npm run -w web i18n:check-usage`**.
4. Run **`crowdin upload sources`** so Crowdin receives the updated English files. If you also changed non-English strings in the repo, run **`crowdin upload translations`**.

After **`crowdin download`**, the translations are already in `shared/i18n/locales/<locale>/*.json`: review the diff, run `i18n:verify-keys`, and commit.

## Two flows: web and mobile

The Crowdin free plan can't host web and mobile strings at the same time, so each has its own config:

| Flow | Config | Before upload | After download | Repo files written |
|------|--------|---------------|----------------|--------------------|
| Web + email | [`crowdin.yml`](../../crowdin.yml) | — | — | `shared/i18n/locales/<locale>/*.json` |
| Mobile | [`crowdin.mobile.yml`](../../crowdin.mobile.yml) | `npm run -w web i18n:export-crowdin-mobile` | `npm run -w web i18n:import-crowdin-mobile` | non-English `mobile/src/i18n/*.ts` |

Run one flow at a time:

1. `crowdin upload sources` (and `upload translations` if you have local non-English fixes). Add `--config crowdin.mobile.yml` to every `crowdin` command for mobile, after the mobile export.
2. Translate in Crowdin, then `crowdin download` (and the mobile import). Commit the changed sources.
3. Delete that flow's source files in the Crowdin UI before uploading the other flow (the `shared/i18n/locales/en/` folder, or `.../crowdin/mobile/en.json`). Translation memory is per project, so it survives the deletion and pre-fills matching strings next time.

Mobile's API error and reading-suggestion strings come from the web flow's `errors.json` and `reading.json` (see [overview.md](overview.md#mobile-and-the-shared-catalog)), so translate them there; the mobile bundle doesn't contain them.

The rest of this page shows web commands; the mobile equivalents follow the table.

## Syncing with Crowdin

### Prerequisites

1. A Crowdin project with **English** as the source language and the same target languages you support in the app (see [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts)).
2. Either:
   - **Crowdin CLI** (this repo recommends the npm package [`@crowdin/cli`](https://www.npmjs.com/package/@crowdin/cli)), plus a configuration file (recommended: `crowdin.yml` at the **repository root**), or
   - A **GitHub / GitLab integration** that syncs files according to rules you configure in the Crowdin UI (equivalent to what `crowdin.yml` expresses).

**Security:** Use environment variables for secrets. Do not commit tokens.

- `CROWDIN_PROJECT_ID` — numeric project id from Crowdin
- `CROWDIN_PERSONAL_TOKEN` — personal access token (Crowdin CLI)

### Installing the CLI (`@crowdin/cli`)

Crowdin publishes a **JavaScript CLI** on npm as [`@crowdin/cli`](https://www.npmjs.com/package/@crowdin/cli). It fits this Node/npm workspace and exposes the `crowdin` command once installed.

**Global install (typical for maintainers):**

```bash
npm install -g @crowdin/cli
```

Confirm it is on your `PATH`:

```bash
crowdin --version
```

**Without a global install** you can run the same CLI via `npx` from any directory:

```bash
npx @crowdin/cli --version
```

Use `npx @crowdin/cli` in place of `crowdin` in the commands below (for example `npx @crowdin/cli upload sources` or `npx @crowdin/cli upload translations`).

**Optional:** Add `@crowdin/cli` as a **devDependency** in the repo root `package.json` if you want a pinned version for the whole team (`npm install -D @crowdin/cli` at the repo root), then run it with `npx crowdin` or an npm script.

### Typical CLI workflow

From the **repository root**, with `crowdin.yml` present:

```bash
export CROWDIN_PROJECT_ID="YOUR_PROJECT_ID"
export CROWDIN_PERSONAL_TOKEN="YOUR_TOKEN"

# Push updated English source strings to Crowdin (new keys, changed copy in en)
crowdin upload sources

# Optional: push local non-English edits from shared/i18n/locales/<locale>/
crowdin upload translations

# Pull translations straight into shared/i18n/locales/<locale>/*.json, then check and commit
crowdin download
npm run -w web i18n:verify-keys
```

If you did not install globally, prefix with `npx @crowdin/cli` instead of `crowdin`. Exact flags may vary slightly with CLI version; use `crowdin --help` if needed.

### `crowdin.yml` in this repo

[`crowdin.yml`](../../crowdin.yml) maps **`shared/i18n/locales/en/*.json`** (one Crowdin file per namespace, `email.json` included) to **`shared/i18n/locales/%two_letters_code%/%original_file_name%`**. Translators see each namespace as its own file, and their key paths are the app's key paths.

[`crowdin.mobile.yml`](../../crowdin.mobile.yml) is the mobile flow, with flat key → string bundles under `web/i18n/locales/crowdin/mobile/`.

Both set **`languages_mapping`** so Crowdin **`pt-BR`** maps to **`pt`**, matching the repo's locale code in [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts).

### Portuguese: `pt` in the repo vs `pt-BR` in Crowdin

The app uses locale code **`pt`** (see [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts)), which is **Brazilian** Portuguese — see the [dialect table in overview.md](overview.md#supported-locales-and-language-tags). Crowdin often uses **`pt-BR`** as the language code.

If downloads would otherwise create a `pt-BR/` folder, use **language mapping** so the files land in **`shared/i18n/locales/pt/`**, matching the app locale code **`pt`**.

## Crowdin project setup (one-time)

1. Create a project; set **English** as the source language.
2. Add target languages aligned with [`shared/platform/i18n.ts`](../../shared/platform/i18n.ts).
3. Prefer file format **JSON**; preserve **nested keys** (do not flatten keys in Crowdin if it would break `api_error.validation_error`-style paths). Set the JSON files' **message syntax to ICU** (file settings in the Crowdin UI), so the editor shows plural forms per CLDR category and checks placeholders. Leave `email.json` without ICU: its `{{name}}` placeholders are the API's own syntax.
4. Connect the repo (integration) or install [`@crowdin/cli`](https://www.npmjs.com/package/@crowdin/cli) and use `crowdin.yml` as above.
5. Run **`crowdin upload sources`**, then invite translators; use **`crowdin upload translations`** when you want local non-English fixes in the repo reflected in Crowdin. After work is done, **`crowdin download`** and open a PR with the updated `shared/i18n` files.

Optional: use Crowdin **translation memory**, **glossary**, and **screenshots** for context; they are project settings, not repo files.

## Troubleshooting

| Issue | What to check |
|--------|----------------|
| Missing translation at runtime | The key exists in `shared/i18n/locales/en/<namespace>.json`; `i18n:check-usage` resolves the call; other locales have the same key path. |
| Wrong or missing file after `crowdin download` | `crowdin.yml` paths; **language mapping** for `pt` vs `pt-BR`. |
| Crowdin missing your local translation edits | Run **`crowdin upload translations`** (not only `upload sources`). |
| `i18n:verify-keys` fails after download | A translator dropped or renamed a placeholder, left a message empty, broke ICU syntax (an unbalanced `{`, or a lone `'` before `{`), or left out a plural category the language needs; fix it in Crowdin (or in the file and `upload translations`). |
| Merge conflicts | Resolve in `shared/i18n/locales/`; run `i18n:verify-keys`. |
| Strings not updating in dev | Restart Nuxt after changing `shared/i18n/locales/` if hot reload misses updates. |
| `crowdin: command not found` | Run `npm install -g @crowdin/cli` or use `npx @crowdin/cli …` instead of `crowdin`. |

## Related files

See the [Related files table in overview.md](overview.md#related-files) for the full map of i18n source files and scripts.
