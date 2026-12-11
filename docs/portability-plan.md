# Portability audit: Vue / Pinia / Nuxt code that won't move cleanly to React

## Context

Goal: keep the TypeScript core framework-neutral so it can be reused by React (and React Native, which the mobile app already uses), or survive a future web-framework swap.

**Starting point:** `shared/` already gives a lot of portability: the `HttpClient` port, the `Translator` port, every endpoint in `shared/<resource>/api.ts`, `LogEntryEditorMachine`, insights, the reading-suggestion algorithm and the Bible core. Mobile's Zustand stores consume these the same way the Pinia stores do.

**What's left:** logic that is still tied to Vue or Nuxt in one of four ways:

- buried inside Pinia `this`-actions;
- wrapped in Vue `computed`/`Ref`;
- reliant on Nuxt runtime globals;
- duplicated by hand in `mobile/src` and already drifting.

The findings come first, ranked by how badly each item transfers. The proposed work follows.

---

## Findings

### 1. Pinia stores mix domain logic with Pinia/Nuxt plumbing (hardest to port)

| Pattern | Where | Why it doesn't transfer |
|---|---|---|
| `useHttp()`, a Nuxt auto-import global with no `import` | every data store (`stores/log-entries.ts`, `user-settings.ts`, `passage-notes.ts`, `passage-note-tags.ts`, `auth.ts`) | Can't run outside Nuxt; hidden dependency |
| `useNuxtApp().$i18n` inside a store | `stores/reading-suggestions.ts`, `stores/auth.ts` | Display strings built in the store against vue-i18n |
| `import.meta.client` / `window.location` / `document.cookie` | `stores/auth.ts`, `stores/theme.ts`, `helpers/app-storage.ts` | Nuxt/Vite compile-time flag; DOM-only |
| Cross-store calls inside actions (`useAchievementsStore()` inside `log-entries`), plus dynamic `import()` to break cycles | `stores/log-entries.ts`, `user-settings.ts` → `date-verse-counts` | Orchestration lives in the store graph; Zustand would need `getState()` rewiring |
| In-place mutation that relies on Vue reactivity: `Object.assign(existing, updated)`, `this.dateVerseCounts[date] = …`, `this.passageNoteTags.push` | `log-entries.ts`, `passage-note-tags.ts`, `date-verse-counts.ts` | Zustand/React need immutable updates; ported naively, the UI won't re-render |
| `this`-bound Options-API actions, `$reset`, function-returning getters (`getReadingUrl`, `getDateVerseCounts`) | all stores | Pinia-specific shape |
| Pure logic inlined in actions: settings field-by-field merge, server-settings normalization, notes query merge plus offset reset, pagination math, `currentLogEntries` look-back filter, `hasLogEntriesForToday` | `user-settings.ts`, `passage-notes.ts`, `log-entries.ts` | Must be re-typed for every framework |

**Duplication has already caused drift.**

- **Date verse counts:** web `date-verse-counts.ts` merges new counts over the previous map, so deleted dates keep stale counts. Mobile's `stores/dateVerseCounts.ts` explicitly replaces the map and documents why.
- **Reading suggestions:** web builds suggestions in a store, and `useDailyReadingProgress` adds new-verse counts. Mobile's `useReadingSuggestions.ts` re-implements both, with different i18n keys.

### 2. Store factories built on Pinia's `this` / `$reset`

- `web/app/helpers/create-editor-store.ts` provides open, the dirty check (`cleanFormValue` JSON compare), close-with-confirm, and the save-never-throws error mapping.
- `web/app/helpers/create-modal-store.ts` provides the same kind of shell for simple modals.
- Mobile re-implements the editor shell in `mobile/src/log-entry-editor/useLogEntryEditor.ts`: `cleanJson`, `isDirty`, error mapping.

The behaviour is framework-neutral, but its current form only works with Pinia.

### 3. Composables whose core is pure but wrapped in `computed` / `Ref`

| Composable | Pure core to extract | Mobile duplicate? |
|---|---|---|
| `useLogEntriesPaging.ts` | `filterAndSort`, `pageStartOffsets`, `groupByDate`, page index / offset math | Log screen does its own |
| `usePagedResource.ts` | page/offset/totalPages + `applyServerMeta` math | n/a |
| `useDailyReadingProgress.ts` | `withNewVerseCount`, `percentOfGoal`, today's entries | Yes, `useReadingSuggestions.ts` |
| `useResolvedPassageNoteTags.ts` | `resolveTags(ids, tags, opts)` | Likely, in mobile notes |
| `useDraftQuery.ts` | draft/baseline/isDirty/apply/cancel | n/a yet |
| `usePassageRangeModel.ts` | flat filter fields ↔ `{start,end}\|null` | n/a yet |
| `useBookListPrefs.ts` | `normalize`, defaults, allowed values (storage is `useCookie`) | **Verbatim copy** in `mobile/src/stores/bookListPrefs.ts` |
| `useLogEntryActions.ts` | action-list builder (which actions, in which order, under which conditions) | Mobile `LogEntryOverlays` |
| `useSettingsWizardStep.ts` | guard / validate / save / result flow | n/a |
| `useOpenInBible.ts` | passage → chapter / just-opened range | `mobile/src/bible/openInBible.ts` |

### 4. Helpers that are already framework-free but stranded in `web/`

These can move almost as they are:

- `helpers/api-error.ts` + `helpers/map-form-errors.ts`. These are **duplicated and diverged** in `mobile/src/api/apiError.ts`, which adds `status` and `parseApiErrorBody`. The error-envelope parsing in `plugins/http.ts` is a third copy.
- `helpers/results-summary.ts`, `helpers/run-with-concurrency-limit.ts`.
- `helpers/route-query-codec.ts`, `log-entries-route-query.ts`, `passage-notes-route-query.ts`. Expo Router and React Router search params have the same `Record<string, string | string[]>` shape.
- `helpers/bible-reading-time.ts` + `bible-book-word-counts.ts`. Mobile doesn't have these yet, so moving them unlocks a feature.
- `helpers/bible-book-guides.ts` + `bible-book-overviews/*`. These are data. The loader in `bible-book-content.ts` uses Vite-only `import.meta.glob`; replace it with an explicit `{ en: () => import(...) }` map.
- `helpers/feedback-form.ts`. Split the pure `validateFeedbackForm` from the Vue `watch`-based `clearFeedbackErrorsOnEdit`.
- `helpers/typed-storage.ts` codecs (`stringCodec`, `enumCodec`, `jsonCodec`, …). The codecs are neutral, but the `Storage` backend is sync Web Storage while mobile is async AsyncStorage.
- `stores/theme.ts`: `parseCookieHeader`, `normalizeThemeMode`.
- `helpers/reading-suggestions.ts` is just a re-export shim of shared. Delete it and import from shared.

### 5. Nuxt runtime features in decision logic

- **Middleware** (`middleware/auth.ts`, `start-redirect.ts`, `valid-book.ts`, `close-open-editors.global.ts`). The "where should this user go" decisions are mixed with `navigateTo`. Extract pure deciders, e.g. `resolveStartPage(user, settings) → route key`, so React Router loaders or Expo Router redirects can reuse them.
- **`plugins/http.ts`**. The ofetch transport and `useRequestHeaders` for the SSR cookie are legitimately web-only. The envelope check, `ApiError` construction and "unauthenticated → logout" policy can move to shared.
- **Other Nuxt APIs:** `useCookie`, `useLocalePath`, `useRouter`, `definePageMeta`. These are fine to keep in the web layer, as long as logic doesn't call them directly.

### 6. i18n is the biggest structural lock-in

- **Embedded translations:** 84 SFCs carry `<i18n>` custom blocks. Translations live inside `.vue` files and use vue-i18n syntax: `a | b` pipe plurals, `{n}` and `{count}`.
- **Separate mobile tables:** mobile uses i18n-js with its own flat tables (`mobile/src/i18n/*.ts`) and different key names (`reading_suggestion_new_testament` vs `reading_suggestion.new_testament`).
- **Separate error mapping:** API error-code → message mapping exists twice, as `$terr` on web and `mobile/src/i18n/translateApiError.ts`.
- **Unused port:** the shared `Translator` port exists but the stores don't use it.

### 7. Small leaks inside `shared/` itself

- `getDefaultBibleApp()` (`shared/bible/apps.ts`) reads `navigator`. Mobile explicitly avoids calling it. Make it take the platform as a parameter.
- `BrowserCache` (`shared/platform/browser-cache.ts`) assumes Web Storage. Mobile uses its own AsyncStorage cache, so an async key-value port would let the cached-computation logic be shared.

---

## Step 0: write this plan to the repo before any code changes

Copy this plan, verbatim (Context, Findings, Recommended work, Verification), to `docs/portability-plan.md`. Commit it on branch `ccr-001f0f54-1xmvr8` as its own commit, before starting Phase 1.

## Recommended work (phased; each phase ships independently)

**Pattern for everything below:**

- shared exports **pure functions or immutable state transitions**;
- Pinia stores and Vue composables become thin wrappers: `computed(() => core(...))`, `this.x = reducer(this.x, …)`;
- Zustand stores and React hooks wrap the same core: `useMemo`, `set(s => reducer(s, …))`.

Don't build a cross-framework store abstraction. Pure cores plus thin adapters is cheaper and ports to anything.

### Phase 1: move pure helpers into `shared/` and remove the mobile duplicates (low risk)
- **API errors:** `ApiError`, `UnknownApiError`, `ApiErrorDetail`, `parseApiErrorBody`, `mapFormErrors`, `toApiErrorCode` → `shared/platform/api-error.ts`. Use the mobile superset (with `status`). Point web `plugins/http.ts` and `create-editor-store.ts`, and mobile `api/apiError.ts`, at it.
- **List and query helpers:** `results-summary`, the route-query codecs (log entries + passage notes), `run-with-concurrency-limit`.
- **Book list prefs:** normalize, defaults and allowed values. Web `useBookListPrefs` and mobile `bookListPrefs.ts` keep only their storage.
- **Reading time and book data:** reading-time + word counts, then book guides/overviews with an explicit loader map in place of `import.meta.glob`.
- **Feedback validation:** `validateFeedbackForm`; check whether mobile's `settings/feedback.tsx` validates on its own.
- **Theme:** `normalizeThemeMode` and the cookie parser.
- **Cleanup:** delete `web/app/helpers/reading-suggestions.ts`.

**Phase 1 status: done.** Deviations from the list above:
- The book *overview prose* (~190 KB across locales) and its `import.meta.glob` loader stay in web. Metro doesn't code-split dynamic imports, so exporting a loader from shared would put every locale's prose in the mobile bundle. The guide metadata, `getBookGuide` and `formatKeyPassage` did move.
- Log-entries route-query date validation no longer depends on dayjs's `customParseFormat` plugin being registered globally (in the app it only was once the import page had loaded).

### Phase 2: extract the cores of the composables and stores
- **Composables:**
  - `paginateLogEntriesByDay(entries, query)` → `{ groups, page, totalPages, effectiveOffset, offsetForPage }`;
  - `resolvePassageNoteTags`;
  - `withNewVerseCount` / `percentOfGoal` / `getTodayProgress`;
  - `buildLogEntryActions(entry, ctx)` returning action *descriptors* (`{ kind: 'edit' }` …) that each platform maps to labels and handlers;
  - `draftQuery` transitions;
  - passage-range ↔ filter mapping.
- **Store reducers and selectors:**
  - `DEFAULT_USER_SETTINGS`, `applySettingsUpdate(settings, update)`, `normalizeServerSettings`;
  - `selectCurrentLogEntries(entries, lookBackDate)`, `upsertById`;
  - `applyPassageNotesQueryUpdate`, `paginationFromMeta`;
  - tag upsert + sort.
- **Shared date-verse-counts recompute** that replaces the map instead of merging over it. This fixes the web drift.
- **Reading suggestions:** build display context through the shared `Translator` port, so the store no longer calls `useNuxtApp()`.
- **Editor session core:** `createEditorSession`, an immutable open / update / isDirty / saveResult → errors. Pinia `create-editor-store` and mobile `useLogEntryEditor` both wrap it. `confirmDiscardIfDirty` stays injected.
- **Post-mutation orchestration:** "after a log-entry mutation: evaluate achievement, refresh suggestions, recompute counts" becomes one shared function with injected callbacks.

**Phase 2 status: done.** Deviations from the list above:
- **Date-verse counts.** Main had already fixed the web drift, and dropped the cache, by the time this landed. Phase 2 only moved the earliest-entry recompute into shared as `recomputeDateVerseCounts`.
- **Reading suggestions.** The web store now holds structured suggestions with no display text. `useDailyReadingProgress` renders them through `describeReadingSuggestion` (`shared/i18n`), as mobile's `useReadingSuggestions` does.
- **Editor session.** It is a set of immutable transitions (`openEditorSession`, `isEditorSessionDirty`, `beginEditorSave`, `editorSaveFailed`, …), not a `createEditorSession` object.
- **Default settings.** `createDefaultUserSettings` takes the Bible app and version as arguments, because `getDefaultBibleApp()` still reads `navigator` until Phase 3.
- **Mobile adoption.** Mobile uses only the cores it has a counterpart for. It has no Log screen, offset pager or draft-query baseline, so log paging, offset pagination and the draft-query transitions are used by web only for now. `runLogEntryMutationEffects` runs only the achievement step on mobile, because mobile's derived stores recompute on subscription.
- **Drift fixes.**
  - Web tag edits now keep the tag's `noteCount`, as mobile already did.
  - Mobile now drops an unknown server Bible version, as web already did.
  - Web log-entry writes no longer mutate the "before" list used for achievement evaluation.

### Phase 3: decouple web runtime and i18n (larger; decide separately)
- **Explicit imports:** replace the `useHttp()` auto-import in stores with an explicit import or injected client. Confine `import.meta.client` to adapters.
- **Middleware:** keep only `navigateTo`; the decisions go to pure functions in shared.
- **i18n:**
  - move SFC `<i18n>` blocks to per-locale JSON;
  - converge on one message format (ICU, which works with i18next/react-intl, or i18n-js-compatible);
  - converge key naming with mobile;
  - share API-error and domain message keys.
- **Shared fixes:** parameterize `getDefaultBibleApp(platform)`; add an async key-value port for `BrowserCache`.

**Phase 3 i18n status: done**, except mobile. Merged from commit `39ec1281` (see `docs/i18n/overview.md`). Mobile reads only the `errors` and `reading` namespaces from shared; the rest is tracked as `mobile-shared-i18n` in `docs/tech-debt.md`. The other Phase 3 items above are still open.

**Housekeeping:** per CLAUDE.md, any phase deferred mid-way gets a `docs/tech-debt.md` entry and `TECH-DEBT(<id>)` markers. Don't add structural docs.

## Verification
- `npm run test:shared`, `npm run test:web`, `npm run lint`. Move existing web helper tests alongside the code into `shared/`.
- `cd mobile && npm test && npm run typecheck && npm run lint && npm run format:check`.
- Add shared unit tests for each extracted core. For date-verse-counts, add a regression test: delete an entry and check that its date's count disappears.
- `npm run test:e2e` for the log, notes, today and settings flows after Phase 2.
