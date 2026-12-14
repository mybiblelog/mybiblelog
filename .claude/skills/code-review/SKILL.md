---
name: code-review
description: >
  Review staged or recently changed code in the My Bible Log project.
  Checks for architectural compliance, design token rules, TypeScript correctness,
  test coverage, and adherence to project conventions. Produces an actionable
  review comment list, optionally auto-fixing safe issues.
allowed-tools: [Bash, Read, Edit, Write]
---
# Code Review
Perform a thorough code review of changes in this repository, checking them against the project's architectural rules, style conventions, and quality standards. Produce a prioritized list of findings with fix guidance.

## Project Overview
My Bible Log is a monorepo with four packages:
- **`api/`** — Hono + TypeScript REST API, the single backend for both `web/` and `mobile/`. Data access goes through a **repository layer over the native `mongodb` driver** (`api/repositories/*.repository.ts`, composed by `api/repositories/useRepositories.ts`) — there is no Mongoose. Route handlers are **framework-agnostic**: `api/http/handlers/*.ts` are pure `(req, deps) => HttpResult` functions that never touch the framework's request/response directly; the Hono-specific translation (including cookies) lives only in `api/http/adapters/hono.ts`, wired up via `api/http/router.ts`. Route tables live in `api/http/routes/*.ts`. Validation uses Zod (`api/validation/`). Errors use typed `AppError` subclasses from `api/http/errors/` (`ValidationError`, `UnauthenticatedError`, `UnauthorizedError`, `NotFoundError`, `TooManyRequestsError`). All endpoints return `ApiResponse` from `api/http/response.ts`. See `.claude/rules/api.md` for the full convention reference.
- **`web/`** — Vue 3 + Nuxt 4 frontend (TypeScript). Source lives under `web/app/`. Components are `.vue` SFCs using `<script setup lang="ts">` (Composition API). State is managed exclusively via **Pinia** stores in `web/app/stores/`. Styling uses global CSS classes (`mbl-*` prefix) and CSS custom properties — no SCSS modules.
- **`mobile/`** — Expo / React Native (TypeScript) client, an independent frontend on the same `api/` backend as `web/`. Source lives under `mobile/src/` (design tokens and components under `src/design`/`src/components`, screens under `app/` via Expo Router). It does not share `web/`'s Vue/Pinia/CSS-token conventions — it has its own design system and its own typed local-storage layer (`src/**/keys.ts`) analogous to but separate from web's `app-storage.ts`. It consumes `@mybiblelog/shared` the same way `web/` and `api/` do. Review mobile changes against mobile-specific conventions, not the Nuxt/Vue or CSS-token checklists below, which apply to `web/` only.
- **`shared/`** — `@mybiblelog/shared` package consumed by `api/`, `web/`, and `mobile/`. Contains domain utilities (`Bible`, `SimpleDate`, etc.).

## Instructions

### 1. Identify the files to review
Start with:
```
git diff --name-only HEAD
```
This captures tracked working-tree changes relative to `HEAD` (staged and unstaged).

If there are no staged or unstaged working-tree changes, identify all new work relative to `origin/main`. First, refresh refs:
```
git fetch origin
```
If `git fetch origin` fails (offline or auth issues), call that out in the review output — any `origin/main` comparison is only as fresh as the last successful fetch.

For committed changes on the current branch since it diverged from `origin/main`:
```
git diff --name-only origin/main...HEAD
```
To include uncommitted changes too:
```
git diff --name-only origin/main
```
For most "what changed in this PR" questions, prefer `origin/main...HEAD`.

If the user specified particular files or a PR branch, diff against that instead. Prefer `...` (three dots) for PR-style "what this branch introduced" diffs.

List the files you are about to review so the user can see the scope.

### 2. Read the changed files
Read every changed `.ts`, `.vue`, and `.css` file in full. Where a changed file is a Vue component, also read closely related files (e.g. the Pinia store it uses, or a parent page that composes it) to check the pattern as a whole.

### 3. Run the automated quality gates
Run linting (covers both `api/` and `web/`):
```
npm run lint
```
Run API integration tests:
```
npm run test:api
```
Run shared package tests:
```
npm test -w shared
```
If any command fails, include all failures in the review output as **P0** issues (must fix before merge). Do not stop — continue the manual checks below.

### 4. Evaluate each file against the checklist below
For each finding, record:
- **Priority** — P0 (blocks merge), P1 (should fix), P2 (suggestion/nit)
- **File + line** — precise location
- **What** — what rule is violated or what is wrong
- **Why** — why it matters
- **Fix** — concrete guidance or a corrected code snippet

---

## Review Checklist

### Architecture — Nuxt / Vue components

- [ ] New Vue SFCs use `<script setup lang="ts">` (Composition API) rather than Options API where feasible, since the project is migrating toward full Vue 3. Existing Options API components are acceptable to leave as-is; flag only new Options API additions in new files as a P2.
- [ ] Components have a single, clear responsibility. Pages in `web/app/pages/` orchestrate data fetching and pass state down to components in `web/app/components/`. Avoid mixing data-fetching logic deep inside leaf components.
- [ ] Pinia store composables (`useXxxStore()`) are called at the top of `setup()` or in `data()`/`methods()`, not inside deeply nested callbacks or conditionally.
- [ ] Components that import from Pinia stores use the typed composable (`useLogEntriesStore()`, etc.) — never import or mutate store state directly.
- [ ] Modals and overlays use the shared `AppModal` / `useDialogStore` / `useActionSheetStore` patterns rather than ad-hoc visibility flags in parent components.

### Architecture — API routes

- [ ] New routes are added to the appropriate route table under `api/http/routes/`. Route files are scoped by domain (e.g. `log-entries.ts`, `auth.ts`). Do not add unrelated logic to a route file.
- [ ] All request body / query parameter inputs are validated with **Zod** via the shared `validate(req, {...})` helper (`api/validation/validate.ts`) before use. Handlers use the validated return value, not `req.body`/`req.query` directly. Raw validated values must not bypass a repository method to reach the database directly.
- [ ] Data access goes through `deps.repositories.x` (the repository layer over the native MongoDB driver — see `.claude/rules/api.md`), not a direct MongoDB driver call from a handler. Direct driver access is reserved for `api/repositories/*` and `api/scripts/*`.
- [ ] Handlers stay framework-agnostic: typed `RouteHandler = (req, deps) => Promise<HttpResult>`, no direct framework (Hono `Context`) access, no direct imports of repositories/auth (must come through `deps`).
- [ ] Errors are thrown using the typed `AppError` subclasses (`ValidationError`, `UnauthenticatedError`, `UnauthorizedError`, `NotFoundError`, `TooManyRequestsError`) from `api/http/errors/`. Do not send raw `res.status(4xx).json(...)` responses or return an error `HttpResult` by hand — throw and let the adapter/error middleware handle it.
- [ ] All responses follow the `ApiResponse` shape from `api/http/response.ts`. Success responses have a `data` key; error responses flow through the error middleware.
- [ ] Protected routes call `deps.authenticate(req)` (backed by `authCurrentUser`) before using `currentUser`. New admin-only routes pass `adminOnly: true` rather than checking `isAdmin` ad hoc in the handler body.
- [ ] No sensitive data (passwords, tokens, full user objects) appears in API response bodies beyond what is explicitly required.

### Routing (Nuxt)

- [ ] Navigation uses Nuxt's `<NuxtLink>` or `navigateTo()`. No bare `<a href>` tags for internal app routes.
- [ ] Route paths are not duplicated as magic strings — if a path appears in more than one place, it should be extracted to a shared constant.

### State management (Pinia)

- [ ] Pinia is the only shared state mechanism. No Vuex, no global reactive objects outside of stores, no event buses for cross-component state.
- [ ] Store actions that call the API use `this.$http` (the Nuxt HTTP plugin) or `fetch`/`axios` — not raw `XMLHttpRequest`.
- [ ] Store state is not mutated outside of actions. Components call actions, not direct `store.someState = value` assignments (except for simple `$patch` calls where appropriate).
- [ ] Stores that depend on each other import and call the other store's composable inside the action, not at module load time (avoids circular dependency issues).

### CSS / Design Tokens — hard rules (P0 if violated)

- [ ] No raw hex color literals (`#xxx`, `#xxxxxx`) in any `.css` or `.vue` `<style>` block — colors must use a `--mbl-*` semantic token or a `--neutral-*` / `--primary-color` primitive token defined in `assets/css/tokens.css`.
- [ ] No `light-dark()` CSS function anywhere in the codebase. Dark mode is applied exclusively via `[data-theme="dark"]` overrides and `@media (prefers-color-scheme: dark)` blocks on `:root:not([data-theme])` — both patterns are already handled in `tokens.css`. Component styles must **not** contain theme logic.
- [ ] No inline `style` attributes for visual styling (color, spacing, typography). Data-driven inline styles (e.g. `style="width: {{ pct }}%"`) for dynamic values are acceptable.
- [ ] New semantic color needs are added to `assets/css/tokens.css` under the `--mbl-*` namespace, with appropriate `[data-theme="dark"]` overrides, before being used in components.
- [ ] `margin`, `padding`, and `gap` use the `--mbl-space-*` scale (`3xs`/`2xs`/`xs`/`sm`/`md`/`lg`/`xl`/`2xl`/`3xl`/`4xl`) rather than raw `px`/`rem` literals. Page-level chrome uses the fluid `--mbl-page-*` tokens instead of a fixed step. `border-radius` uses `--mbl-radius-*`. `box-shadow` uses a `--mbl-shadow-*` / `--mbl-ring-*` / `--mbl-focus-ring` token — never hand-written offsets, even when the color is tokenized, since raw geometry does not pick up the dark-theme overrides. All four are enforced by `declaration-property-value-allowed-list` in `web/.stylelintrc.json`, so `npm run -w web lint:css` is the check.
- [ ] The narrow exceptions to the spacing rule are font-relative control padding (`em`, so `.mbl-button--sm/--lg` scale), 1px hairlines and negative border-collapse offsets, and third-party brand specs. Each must carry a `stylelint-disable-next-line` with a reason — a bare literal that merely passes lint via the `calc()`/`em` escape hatch is still a finding.

### CSS / Design Tokens — conventions (P1)

- [ ] New component-specific styles are added to a `<style scoped>` block in the SFC, or to an `mbl-*.css` file in `assets/css/mbl/` if the style is part of the shared design system. Global stylesheet pollution (unscoped classes that could conflict) is a P1.
- [ ] Class names follow the `mbl-*` prefix for shared/reusable classes, and a component-specific `kebab-case-name__element` pattern for scoped styles.
- [ ] Typography values use `--mbl-*` tokens rather than hard-coded literals. `z-index` values use the `--z-index-*` tokens from `tokens.css`. (Spacing, radius and shadows are P0 above — stylelint enforces those.)
- [ ] The `box-shadow` token matches the element's *role*, not just a plausible size: `--mbl-shadow-card` / `-card-raised` / `-card-hover` / `-card-pressed` for resting surfaces, `-popover` for dropdowns/menus/tooltips/toasts, `-floating` for the FAB and install prompt, `-modal` for centered modals, `-panel` for edge-anchored sheets and drawers. Reaching past a role alias to a raw `--mbl-shadow-1..4` level, or to `--mbl-shadow-cta` outside marketing content, is a finding. See the block comment above the ladder in `tokens.css`.
- [ ] New media queries use the breakpoint mixins from `web/app/assets/css/mixins/breakpoints.css` (`@mixin mbl-mobile` / `mbl-tablet` / `mbl-wide` / `mbl-nav-mobile` / `mbl-desktop`) rather than a new raw pixel threshold. One-off thresholds tied to an intrinsic content width (380/500/549/550/600/640/900/1216/1408) are grandfathered; a *new* raw threshold near an existing breakpoint is a finding.
- [ ] Anything that scrolls to the bottom of the viewport reserves `--mbl-fab-clearance`, or its last row ends up underneath the fixed feedback button.

### TypeScript

- [ ] TypeScript strict mode is enabled (`"strict": true` in both `web/tsconfig.json` and `api/tsconfig.json`). No `any` types unless genuinely unavoidable and annotated with a justifying comment (P1).
- [ ] No non-null assertions (`!`) on values that could realistically be `null` or `undefined` at runtime (P1).
- [ ] Prop types in Vue components are declared with TypeScript interfaces or `PropType<T>` — not as untyped `Object` / `Array` props.
- [ ] Async functions that can reject have error handling at the call site (`try/catch` or `.catch()`). Unhandled promise rejections are a P1.
- [ ] Zod schemas in the API are used to infer TypeScript types (`z.infer<typeof schema>`) rather than defining parallel manual types.
- [ ] Types shared between `api/` and `web/` live in `shared/` or are duplicated with an explicit comment — they must not be imported cross-package directly.

### Imports

- [ ] Nuxt imports use `~/*` or `@/*` aliases (both map to the `web/app/` source root). No relative `../../` paths that cross directory boundaries.
- [ ] API imports use relative paths or the TypeScript path aliases configured in `api/tsconfig.json`. Do not import from `web/` in `api/` or vice versa — use `@mybiblelog/shared` for cross-package code.
- [ ] The `@mybiblelog/shared` package is always imported from its public index (`@mybiblelog/shared`), not from internal file paths.

### Tests

- [ ] New API route handlers have test coverage in one or both of the two Vitest styles used in `api/test/`: integration tests (`api/test/*.test.ts`) using `requestApi` (in-process against the Hono app by default; `API_TEST_MODE=live` targets a running server) with real test-user setup via `createTestUser` / `deleteTestUser`, and/or handler unit tests (`api/test/*.handlers.test.ts`) that call the handler directly with fake `RouteDependencies`/`HttpRequest` — no DB/server. Prefer the handler-unit style for new business logic; integration tests remain the source of truth for HTTP-contract coverage. Do not mock the database in integration tests — they hit the real (test) database.
- [ ] New utility functions in `shared/` have Jest unit tests co-located as `*.test.ts` files.
- [ ] New significant user-facing flows have a Playwright e2e spec added to `e2e/`. Tests use role-based or label-based selectors (`getByRole`, `getByLabel`) over CSS selectors where possible.
- [ ] `data-testid` attributes are added to interactive elements that Playwright tests need to target (e.g. `data-testid="log-entries"`, `data-testid="reading-suggestions"`).
- [ ] API tests clean up after themselves: every test that creates data (users, log entries, etc.) deletes it in a `finally` block.

### General code quality

- [ ] No `console.log` / `console.warn` / `console.error` left in production code (P1). Use the API's error middleware for server-side errors; surface errors in the UI via the toast/dialog stores.
- [ ] No commented-out code blocks checked in (P2).
- [ ] No TODO or FIXME comments introduced without a corresponding issue or clear explanation (P2).
- [ ] No hardcoded API URLs, user IDs, or environment-specific strings outside of `.env` files or `web/nuxt.config.ts` runtime config / `api/config/`.
- [ ] i18n: user-visible strings in `web/` use `$t('key')` translation keys, not hardcoded English text — unless the string is genuinely internal (admin-only, dev-only).

---

### 5. Produce the review report
Group findings by priority. Format each finding as:
```
**[P0]** `api/http/routes/log-entries.ts` (line 42)
**Rule:** All inputs must be validated with Zod before use
**Issue:** `req.body.date` is passed directly to the Mongoose query without validation.
**Fix:** Parse the body through the relevant Zod schema first and use the typed output.
```

After listing all findings, provide a short **Summary** section:
- Total P0 / P1 / P2 counts
- Overall assessment: Ready to merge / Needs changes / Blocked

If there are zero findings, say so explicitly: "No issues found — looks good to merge."

### 6. Offer to auto-fix (optional)
If the user asks you to fix issues, or if all findings are purely mechanical (stray `console.log`, missing `data-testid`, import style), offer to apply the fixes directly. After applying, re-run `npm run lint` and confirm it passes.
