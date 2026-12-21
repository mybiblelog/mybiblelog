# Tech Debt Register

Workarounds and deferred follow-ups that should be undone later, kept in one place so they can be reviewed without searching the repo for them.

**Last reviewed:** 2026-11-01

## What goes here

An entry belongs here when there is a concrete thing to undo or finish later:

- A workaround for a bug or gap in a dependency, waiting on an upstream fix (an override, a pin, a config flag, a shim).
- A follow-up that was deliberately deferred (for example, a compatibility flag kept on until call sites are migrated).

Permanent design decisions and constraints don't belong here, even when they're unusual. Document those next to the code.

## Conventions

- **ID:** each entry has a stable kebab-case ID, used as its heading.
- **Code marker:** every code site carries a `TECH-DEBT(<id>)` comment next to the workaround, so `git grep -n "TECH-DEBT("` lists every site. JSON files (`package.json`) can't hold comments, so for those the entry's **Where** field is the only record.
- **Fields:**
  - **Where:** the file(s) involved.
  - **Why:** the problem being worked around.
  - **Remove when:** the condition that ends the debt.
  - **Check:** a quick way to tell whether that condition is met.
  - **Tracking:** an upstream issue or PR, if one exists.
  - **Added:** when the entry was added.
- **Resolving:** remove the workaround, its `TECH-DEBT` markers and its entry in the same change. Git history keeps the record.

## Reviewing

1. For each entry, run its **Check** (usually `npm outdated` / `npm view <pkg>` plus the linked issue).
2. When a fix has shipped, upgrade, remove the workaround, and run the affected tests (the full e2e suite for anything web/SSR).
3. Update **Last reviewed** above.

---

## Waiting on upstream

### otp-token-email-header

- **Where:** `api/services/email/email-templates/helpers.ts` (`buildOtpTokenHeader`)
- **Why:** The code emails send an `OTP-Token: "<code>"; origin="<site origin>"` header from an early IETF draft (an email form of SMS origin-bound codes), so mail clients and browsers could offer the code without heuristics. No client reads it yet, and the draft's syntax may change or be dropped.
- **Remove when:** the draft becomes an RFC (then match its final syntax) or is abandoned (then delete the header).
- **Check:** look up the draft's status on datatracker.ietf.org, and whether WebOTP gained an `email` transport.
- **Tracking:** none filed yet.
- **Added:** 2026-12-08

### vue-i18n-ssr-devtools-leak

- **Where:** `web/app/plugins/devtools-ssr-leak.server.ts`
- **Why:** In dev, vue-i18n registers its devtools plugin on every SSR request's app. It uses `@vue/devtools-api` v6, which queues the registration on `globalThis.__VUE_DEVTOOLS_PLUGINS__` when no devtools hook exists (never, on the server), so each rendered app is kept forever. The Nitro dev worker runs out of heap after about 1,000 renders, and the late e2e specs fail with 500s or `ERR_CONNECTION_REFUSED`. Production is unaffected.
- **Remove when:** vue-i18n skips devtools setup during SSR, or moves to `@vue/devtools-api` v7+.
- **Check:** `npm ls @vue/devtools-api` (is vue-i18n still on 6.x?), then delete the plugin and run the full e2e suite. It should pass without the dev server's memory climbing.
- **Tracking:** none filed yet.
- **Added:** 2026-10-30

### nuxt-i18n-nitro-auto-imports

- **Where:** `web/nuxt.config.ts` (`experimental.nitroAutoImports: true`)
- **Why:** `compatibilityVersion: 5` turns Nitro auto-imports off, and since Nuxt 4.6.2 that also removes them from `#imports` in the server bundle. `@nuxtjs/i18n`'s server runtime still imports `useRuntimeConfig` from `#imports`, so without the flag the web build fails with `"useRuntimeConfig" is not exported by "virtual:#imports"`.
- **Remove when:** `@nuxtjs/i18n` imports from `nitropack/runtime` instead.
- **Check:** `npm view @nuxtjs/i18n version` against the linked issue, then remove the flag and run `npm run build -w web`.
- **Tracking:** [nuxt-modules/i18n#4175](https://github.com/nuxt-modules/i18n/issues/4175)
- **Added:** 2026-10-30

### vite-pwa-dev-sw-route-markers

- **Where:** `web/nuxt.config.ts` (`hooks['vite:serverCreated']`)
- **Why:** `@vite-pwa/nuxt` registers its dev-server route markers only when `vite:serverCreated` fires with `isServer: false`. Under `experimental.viteEnvironmentApi` (the default at `compatibilityVersion: 5`) the hook fires once with `isServer: true`, so `nuxt dev` serves no service worker. The hook re-adds the markers.
- **Remove when:** `@vite-pwa/nuxt` drops or relaxes its `if (isServer) return` guard.
- **Check:** `npm view @vite-pwa/nuxt version`, then remove the hook and confirm `/dev-sw.js?dev-sw` still registers in `nuxt dev`.
- **Tracking:** none filed yet.
- **Added:** 2026-10-30

### mobile-eslint-9

- **Where:** `mobile/package.json` (`eslint ^9`)
- **Why:** `eslint-config-expo` depends on `eslint-plugin-react@7.37`, which caps its peer range at ESLint 9 and calls `context.getFilename()`, which ESLint 10 removed.
- **Remove when:** `eslint-plugin-react` (via `eslint-config-expo`) supports ESLint 10.
- **Check:** `npm view eslint-plugin-react peerDependencies.eslint`
- **Tracking:** none.
- **Added:** 2026-07

### reanimated-flatlist-exiting

- **Where:** `mobile/src/components/organisms/AnimatedList.tsx`
- **Why:** On the New Architecture, Reanimated `exiting` animations inside a FlatList often never finish, leaving a permanent gap, so removed rows disappear instantly instead of animating out.
- **Remove when:** the linked Reanimated issue is fixed; then restore an `exiting` animation on cells.
- **Check:** issue status, then try an `exiting` animation on delete on an Android device.
- **Tracking:** [software-mansion/react-native-reanimated#8665](https://github.com/software-mansion/react-native-reanimated/issues/8665)
- **Added:** 2026-07

### reanimated-reduced-motion-entering

- **Where:** `mobile/src/design/animations/entering.ts` (`useEntering`), used by every Reanimated `entering` in the app
- **Why:** Reanimated inserts a view with an `entering` animation at opacity 0 and relies on the animation to show it. On Android under reduced motion (latched at bundle load from "Remove animations" or zeroed animation scales), the animation finishes before the view mounts and the view stays invisible while still taking up space (checklist chapter grids, empty states). `useEntering` skips `entering` under reduced motion, where it would be instant anyway.
- **Remove when:** a Reanimated release includes the fix (4.7.2 or 4.8.0); then replace `useEntering(x)` with `x`.
- **Check:** zero the three animation scales, cold-launch the app, restore the scales, then expand and collapse a book on the Checklist tab about 10 times; every chapter grid must show.
- **Tracking:** [software-mansion/react-native-reanimated#11174](https://github.com/software-mansion/react-native-reanimated/issues/11174) (fixed by #10811, unreleased as of 4.7.1)
- **Added:** 2026-11-12

### rngh3-jest-ui-runtime-bindings

- **Where:** `mobile/jest.setup.ts`
- **Why:** Gesture Handler 3 queues a call to worklets' `getUIRuntimeHolder` on import. Jest resolves worklets' web build, which throws on that call, so every test that renders a gesture fails. The mock replaces RNGH's binding installer with the no-op its own web build uses.
- **Remove when:** `react-native-gesture-handler/jestSetup` mocks the installer itself, or worklets' jest build supports `getUIRuntimeHolder`.
- **Check:** delete the mock and run `npm test` in `mobile/`.
- **Tracking:** none.
- **Added:** 2026-11-01

## Internal follow-ups

### cloudflare-workers-blockers

- **Where:** `api/mongo/useCollections.ts`, `api/repositories/helpers/user-auth.ts`, `api/repositories/user.repository.ts`, `api/http/handlers/sitemap.ts`, `api/services/email/email-service.ts`, `api/services/reminder.service.ts`
- **Why:** the API runs on Hono, which can deploy to Cloudflare Workers, but these pieces only work on Node. The `mongodb` driver needs a raw TCP socket. `bcrypt` is a native addon (bcryptjs or WebCrypto would work). The sitemap and email logo read files from disk at runtime. The reminder service runs on `setInterval` (Workers would use a Cron Trigger). Deploying to Workers was deferred when Express was replaced.
- **Remove when:** each site runs on Workers, or Workers deployment is dropped as a goal.
- **Check:** `git grep -n "TECH-DEBT(cloudflare-workers-blockers)"`.
- **Tracking:** none.
- **Added:** 2026-12-08

### usfm-client-migration

- **Where:** `shared/log-entry/api.ts`, `shared/passage-notes/api.ts`
- **Why:** the API accepts USFM passage references (see [USFM Passages](usfm-passages.md)), but the clients still send integer verse id pairs. Converting at these request boundaries moves them onto USFM without touching client state. Mobile's offline queue stays integer-based and converts at send time.
- **Remove when:** every client sends `passage` / `filterPassage`.
- **Check:** `git grep -n "TECH-DEBT(usfm-client-migration)"`.
- **Tracking:** none.
- **Added:** 2026-11-02

### proposed-form-controls

- **Where:** `web/app/assets/css/proposed/form-controls.css`, previewed on the dev-only `/design-system` page (`web/app/components/design-system/DsFormProposalSection.vue`)
- **Why:** Buttons, inputs, selects and file pickers use different radii, heights and focus styles. The fix is written and previewed but not applied, because it changes how every form looks and several components need updating by hand.
- **Remove when:** the proposal is applied (the page's "Applying it" steps) or rejected. Delete the CSS file and the page section either way.
- **Check:** `git grep -n "mbl-control-height" web/app/assets/css/tokens.css` finds a match once it has been applied.
- **Tracking:** none filed yet.
- **Added:** 2026-12-19

### legacy-unsupported-reading-pairs

- **Where:** `web/app/stores/user-settings.ts` (`uploadDeviceBibleApp`), `web/app/composables/useOpenInBible.ts`, `mobile/src/stores/userSettings.ts` (`uploadDeviceBibleApp`), `mobile/src/bible/useOpenPassageInBible.ts`
- **Why:** the reading app used to be saved only on each device, with no check that it offers the reader's translation. Clients now upload a device's app the first time the account has none. The server refuses a pair the app can't open, so those choices stay on the device. Their reading links open the translation on another site, with a notice. The server never holds such a pair, so this cleanup needs no database migration.
- **Remove when:** around 2027-03. By then, devices that still hold a refused pair are likely inactive. Delete the upload helpers and the device-only fallback in `loadServerSettings` / `applyServerTruth`. Keep the substitution notices, which also cover apps that can't open on a platform.
- **Check:** `git grep -n "TECH-DEBT(legacy-unsupported-reading-pairs)"`, and in Mongo count accounts still without an app (`settings.preferredBibleApp` missing or `null`) that were active recently.
- **Tracking:** none.
- **Added:** 2026-12-13

### bible-com-version-ids

- **Where:** `shared/bible/translations.ts` (`bibleComVersionId`), `shared/bible/apps.test.ts`
- **Why:** several translations reused another translation's Bible.com id, so YouVersion and Bible.com links opened a different translation. Those ids were removed, which makes the pairs unsupported: LBLA, TURK, S21, NEG1979, NVIPT, ARA, ELB, HFA and NKRV. TURK (Turkonyak) has no confirmed code on any reading site, so no link opens it.
- **Remove when:** each translation's real id is confirmed on bible.com/versions and added (or the translation is confirmed missing there).
- **Check:** `git grep -n "TECH-DEBT(bible-com-version-ids)"`; the `lets every translation open in some website` test lists the translations with no site.
- **Tracking:** none.
- **Added:** 2026-12-13
