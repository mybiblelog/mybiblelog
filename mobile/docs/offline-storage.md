# Offline Storage & Cross-Version Migrations

How the mobile app persists data on the device, and how that data is upgraded
between app versions.

> **TL;DR — storage engine choice.** The app uses **AsyncStorage** (key-value
> JSON), not SQLite. This is deliberate: the data is tiny and always consumed
> whole, so a relational store adds cost with no benefit. See
> [Why not SQLite](#why-not-sqlite-or-drizzle) for the reasoning and the
> conditions under which we'd revisit it.

---

## Part A — How data is stored on the device

### Principles

- **Offline-first.** Log entries can be created/edited/deleted with no network;
  changes queue locally and sync when connectivity + auth return (see
  [the offline mutation queue](#the-offline-mutation-queue)).
- **AsyncStorage for app data, SecureStore for secrets.** Non-sensitive data is
  JSON in AsyncStorage; auth tokens live in the OS keychain via `expo-secure-store`.
- **Load-all, compute-in-JS.** The primary dataset is loaded fully into memory
  and every derived value (calendar counts, whole-Bible progress, achievements)
  is computed by folding over the whole array. There is no partial/indexed read
  anywhere. At this data scale (see below) that is simpler and fast enough.

### Storage backends in use

| Backend | Package | Used for |
|---|---|---|
| **AsyncStorage** | `@react-native-async-storage/async-storage` | Log entries, mutation queue, settings, derived caches, UI prefs, the schema-version marker |
| **SecureStore** | `expo-secure-store` | Auth session token + last-logged-in email (falls back to `sessionStorage` on the web target) |

There is **no SQLite / Realm / WatermelonDB / MMKV**.

### Key catalog

Every key lives in **one typed registry**, `src/storage/keys.ts` — read that file
for the authoritative list of keys and their value types (a table here would just
drift).

**Server-side passage notes are online-only** — they are paginated from the API and
never persisted on device. What *is* persisted is the offline *staging* layer:
notes created on device before they sync (`passageNotes.local.v1` + its mutation
queue). A local note is dropped once its create syncs and thereafter comes back
through the normal paginated list.

**Tags are online-only, with no staging layer at all** — no local key, no mutation
queue. A tag can only be created against a live, authenticated API. Because that
makes the app's offline-first promise untrue for one specific action, the two
Create Tag entry points **withdraw the action instead of failing it**: see
`useCanCreateTags` / `TagCreationNotice` in
`src/components/organisms/TagCreationGate.tsx`. Giving tags a real offline queue
means solving clientId→serverId remapping for queued notes that reference a tag
that hasn't synced yet — deferred, not overlooked.

**User settings sync is normally pull-only (server wins on every sign-in) — with
one deliberate exception.** The onboarding wizard and the Reading settings
screen let a signed-out user choose real settings (goal, translation, canon)
before any account exists. If the ordinary pull ran unconditionally, a newly created account's
server defaults would land a moment after sign-in and silently overwrite those
choices. `settingsPendingServerPush` (`userSettings.pendingServerPush.v2`) covers
exactly that case. It lists the fields the user set while signed out
(`dailyVerseCountGoal`, `preferredBibleVersion`, `includeDeuterocanonical`), is checked before the pull on the next sign-in, and is
removed once pushed. Only the listed fields are pushed. `lookBackDate` is never
one of them: pushing it could overwrite a returning user's tracker start and
hide their prior progress, so it is settled separately (below). The v1 boolean pushed every field, which is why
migration 0003 replaced it. See `stores/userSettings.ts`.

**The tracker start date is settled before the first upload.** A new account's
`lookBackDate` defaults to the day it was created, so letting the server win
would hide everything a guest read before signing up. Nothing in a sign-in says
whether the account is new, so the app infers it: an account with no log entries
is new, and takes the guest's date. That only works while the guest's own
entries are still on the device, which is why the log queue waits for
`ensureTrackerStartSettled()` before it uploads. An account that already has
entries keeps its date, since that may be a deliberate fresh start, and Today
offers the earlier one (`userSettings.trackerStartOffer.v1`).

**Settings with nothing stored are anchored, then persisted on first hydrate.**
If `userSettings.v1` is absent or corrupt, the store derives defaults whose
`lookBackDate` is the earliest logged entry (or today, when the log is empty),
and writes them at once. Without that write, the default would be recomputed on
every launch, and a guest who never edits a setting would see their tracker
start slide forward to each new day. An unreadable key persists nothing (see the
durability model below).

### Data shapes

Source-of-truth types (don't duplicate them — link):

- `StoredLogEntry` / `PendingLogEntryMutation` — `src/storage/logEntries.ts`
  (`StoredLogEntry = LogEntry & { clientId: string }`, where `LogEntry` is
  `src/types/log-entry.ts`).
- `LocalUserSettings` — `src/settings/userSettingsStorage.ts`.
- Cache envelope `{ value, expiresAt }` — `src/storage/dateVerseCountsCache.ts`.
- Schema version — `src/storage/schemaVersion.ts`.

### The offline mutation queue

`logEntries.mutations.v1` is a write-ahead log of `create` / `update` / `delete`
operations. Pure logic lives in `src/log-entries/sync.ts`; the drain loop is
`syncNow()` in `src/stores/logEntries.ts`.

- Each entry has a stable **`clientId`** (offline identity) plus, once synced, a
  server **`id`**. Mutations are keyed by `clientId`.
- Operations **coalesce** (`coalesceCreate/Update/Delete`): e.g. a create then a
  delete of an unsynced entry cancels out; an update folds into a pending create.
- On drain, **transient** failures (network, 5xx, 401/403 auth, 408, 429) stay
  queued; **permanent 4xx** failures are dropped (`isPermanentMutationError`) so
  one bad mutation can't stall the queue forever.

### Durability & failure model

- **Reads never throw, but they say why they came back empty.**
  `typedStorage.read()` returns `ok` / `absent` / `corrupt` (stored bytes don't
  parse) / `unreadable` (the backend itself threw — a locked keychain, a disk
  error). `get()` still collapses all three failure states to `null` for callers
  that can't act on the difference.
- **A key whose read failed is quarantined**, and `setDerived` — the write of a
  value computed from an earlier read of that same key — is refused while it is.
  This is what stops a degraded read from becoming a durable delete: without it,
  a loader that can't reach the disk returns `[]`, the store persists that `[]`,
  and the user's data is gone. Plain `set` is unaffected, because it replaces the
  value outright and doesn't depend on what was there.
- Quarantine clears on a later successful read (`ok`, `absent` and `corrupt` all
  prove the backend works), a successful `remove`, or a successful authoritative
  `set` (which has already replaced the bytes being protected). It must **never**
  be cleared by a speculative probe before a derived write: that would read the
  real value and then let the caller's stale-derived value overwrite it — the
  same data loss, a moment later.
- **A quarantine is recovered, not waited out.** `src/storage/health.ts` keeps
  the set of keys currently failing and, for each, how to reconcile it. Recovery
  runs when the app is foregrounded — the signal that the device was unlocked,
  which is what usually fixes a refusing backend — and on a short `250/1s/3s`
  ladder after the first failure, which turns "launched before first unlock" into
  a blip instead of a dead session. Without it, `userSettings` and `passageNotes`
  stayed write-protected until relaunch, because nothing else ever re-read or
  authoritatively rewrote them.
- **Registration is the opt-in.** Only keys passed to `registerManagedKey` count
  as degraded. A read failure on a key whose every write is an authoritative
  `set` (`themeMode`, `locale`, `forceUpgradeStatus`) costs the user nothing and
  must not claim their changes aren't saving. Write failures *do* count even
  though they never quarantine: disk keeps its last good value, but the change
  the user just made did not land.
- **A rehydrator must consume what it reads.** This is the one subtle rule. The
  note above says a quarantine must never be cleared by a *probe* — and a
  rehydrator's read is a probe. It is safe for exactly one reason: it merges the
  value it just read back into memory instead of discarding it, in the
  continuation immediately after the `await`, where no store action can
  interleave. A rehydrator that reads and throws the value away recreates the
  original data-loss bug.
- **The reconciliation is per-key, and memory does not simply win.** Lists
  (`logEntries`, `passageNotes`) union by `clientId` with memory winning, so work
  done during the outage survives and everything the failed read hid comes back;
  the accepted trade is that an entry *deleted* during the outage reappears —
  bounded, and far better than memory's partial list overwriting the stored one.
  `userSettings` is a single object, so it tracks which fields were actually
  written and overlays only those onto disk: taking memory wholesale would
  promote a hydration default — a look-back date silently reset to today — into
  durable truth. `absent`/`corrupt` mean there is nothing to merge, so memory is
  re-persisted; `unreadable` means still broken, so nothing changes.
- The trade that remains: while a key is degraded, writes to it are still
  dropped, so data created in that window is lost if the app is killed before
  recovery runs. That is deliberate — the alternative destroys everything already
  stored, which is unbounded and, for local notes, has no server copy.
- **The user is told.** `StatusBanner` (`src/components/molecules/`) shows
  "changes can't be saved right now" whenever any managed key is degraded, taking
  priority over the connectivity copy — a queue that can't be written to makes
  "will sync when you reconnect" a false promise. Before this, a refused write
  reported to Sentry and returned `false`, every caller ignored the boolean,
  Sentry is a no-op without a DSN, and the UI showed the change applied.
- All writes are **best-effort** and report their outcome (`Promise<boolean>` +
  `reportHandledError`) — persistence never crashes the app. A failed write does
  *not* quarantine: disk still holds the last good value, so the next write is a
  legitimate repair.
- All reads run **defensive type-guards** (`isLogEntry`, `isLocalUserSettings`,
  `isPendingMutation`) that silently drop malformed records and fall back to
  defaults.
- **`clearAuthSession()` returning `false` means the token is still on disk.**
  `logout()` retries, then sets a session-lifetime flag so no later read can sign
  the user back in — a shared-device privacy concern, not just a correctness one.
- **Derived caches are disposable.** `cache.dateVerseCounts` and
  `cache.bibleProgress` are recomputed from the log entries; deleting them just
  forces a rebuild on next launch.

### Security note

Secrets (the auth token) live **only** in SecureStore (OS keychain), never in
AsyncStorage. Nothing sensitive is written to the plain key-value store.

---

## Part B — How data is updated between app versions

### Versioning model — two complementary mechanisms

1. **Per-key `.vN` name suffix** (e.g. `logEntries.v1`). Use this for a
   **wholesale replacement**: when a key's shape changes so drastically that the
   old data is simply abandoned, write to `…v2` and let the old key rot (or delete
   it in a migration). Coarse; no transform.
2. **Global `storage.schemaVersion` integer** (`src/storage/schemaVersion.ts`).
   Use this for **in-place transforms** that must preserve existing data, possibly
   spanning multiple keys. This is the number the migration runner advances.

Prefer the schema-version mechanism for anything that must keep user data. Reach
for a `.vN` bump only when the old shape is genuinely disposable.

### The migration runner

- Lives in `src/storage/migrations/runner.ts`; the ordered registry is
  `src/storage/migrations/index.ts`.
- Runs in `src/stores/init.ts` **before any Zustand store hydrates** — the
  `initStores()` body `await runStorageMigrations()` first, then calls the `init*`
  functions. So loaders always read already-migrated bytes.
- **Forward-only, idempotent, one step per version.** Each step's `up()` runs in
  a try/catch; the stored version advances only *after* a step succeeds. A failure
  stops progression and is reported via `reportHandledError` — it never blocks app
  start. Because steps are idempotent, a failed step retries next launch.
- **An unreadable version marker aborts the run.** `getStoredSchemaVersion()`
  returns `null` (not `0`) when the read throws, and the runner skips this launch
  and reports. Treating it as `0` would look like a fresh install and replay every
  step — survivable only for as long as every step happens to be idempotent, and
  a backend that can't be read probably can't be written either.

### Authoring a migration (playbook)

1. Bump `CURRENT_SCHEMA_VERSION` in `src/storage/schemaVersion.ts` by one.
2. Add `src/storage/migrations/NNNN-name.ts` exporting `async function up()`.
3. Register it in `src/storage/migrations/index.ts` (`MIGRATIONS` is asserted
   contiguous from 1 at module load, so a gap fails loudly).
4. **Operate on raw JSON keys only** — `AsyncStorage.getItem` / `setItem`. Never
   import today's typed loaders or `LogEntry`: a migration is frozen in time and
   must not break when those types drift.
5. Make it **idempotent** (safe to run twice) and a **no-op** when there's nothing
   to do (absent key, already-migrated records).
6. Add a co-located `NNNN-name.test.ts`.

**Worked example — the `0001-baseline` migration**
(`src/storage/migrations/0001-baseline.ts`) formalizes the historical implicit
backfill: it reads raw `logEntries.v1`, ensures every entry has a `clientId`
(derived from its server `id` or freshly generated), and re-persists only if
something changed. It's a no-op for entries that already have a `clientId`.

### Compatibility guarantees

- **Forward-only.** There are no down-migrations. A newer binary migrates older
  data on first launch; there is no path back.
- **Older binaries tolerate newer data.** Loaders use type-guards that ignore
  unknown fields, so installing an older build after a newer one won't crash — it
  just ignores what it doesn't understand.
- **Never destroy data you don't understand.** Type-guards drop only clearly
  malformed *records*, and only for that read — they never rewrite the store to
  remove unknown fields. Migrations, likewise, transform rather than truncate.
  The same rule covers data you *can't* read: a key whose read failed is
  quarantined against derived writes (see **Durability & failure model**), and an
  unreadable `storage.schemaVersion` marker skips migrations for that launch
  rather than treating the install as fresh and replaying every step.

### Cross-version scenarios

- **Add a field with a default** — either read-time defaulting in the loader (for
  optional fields) or a migration that backfills the default into each record.
- **Rename / move a field across keys** — a migration reads the old key, writes the
  new shape (or a new key), and removes the stale one. Bump the schema version.
- **Retire an implicit inline migration** — once `0001-baseline` has shipped and
  baked for a release (every install has passed schema v1), the inline
  `ensureClientIds` branch in `loadLogEntries` can be deleted, leaving a pure
  loader. Do this in a follow-up release, not the same one.
- **Invalidate a derived cache after a shape change** — just `removeItem` the
  `cache.*` key in a migration; the store recomputes it from the log entries.

### Testing & release checklist

- Unit-test the migration against the in-memory AsyncStorage mock:
  fresh-install, idempotency, and no-op cases at minimum.
- **Migrations are frozen once shipped.** Never edit a released migration — add a
  new one and bump the version. Editing a shipped step means installs that already
  ran it won't pick up the change.
- CI gates (`.github/workflows/mobile-ci.yml`) must pass: `npm run typecheck`,
  `npm run lint`, `npm run format:check`, `npm test`.

---

## Why not SQLite (or Drizzle)?

Evaluated and deliberately declined for the current app:

- **Data volume is trivial.** Log-entry records are ~80 bytes; even logging the
  whole Bible in chapter ranges is ~1,200 entries. The full array is ~100–250 KB
  — parse/serialize is sub-millisecond. There is no performance problem to solve.
- **Access pattern nullifies SQLite's advantage.** Every derived value folds over
  the *entire* array, so there is no indexed/partial-read workload. SQLite would
  load all rows and rebuild the same in-memory array.
- **The backend is MongoDB** (document store, ObjectId string IDs). There is no
  shared SQL schema to reuse, so a relational ORM (Drizzle/drizzle-kit) on device
  would be a second, inconsistent data model with real setup + native-module +
  test-tooling cost.
- **The offline queue already works** (`src/log-entries/sync.ts`); SQLite wouldn't
  improve it, only relocate it.

**Revisit SQLite only when two or more of these become true:**

1. Passage notes & tags become fully offline (free-text bodies + tag/full-text
   search over thousands of rows) — the most likely future trigger.
2. Full offline Bible **text** is bundled on device (large blob + range queries;
   arguably a separate read-only asset store regardless).
3. A genuine partial/indexed read appears (e.g. "entries for book Y" without
   loading everything).
4. Cross-entity relational queries/joins across notes, tags, and entries run on
   device.
5. The whole-array-rewrite-per-mutation cost shows up in profiling — the cheaper
   fix there is debounced/batched writes, not SQLite.
