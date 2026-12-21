import { fetchLogEntries, isBibleVersionKey, type ServerUserSettings } from "@mybiblelog/shared";
import { create } from "zustand";
import {
  DEFAULT_LOCAL_USER_SETTINGS,
  type LocalUserSettings,
  deriveDefaultSettings,
  readLocalUserSettings,
  saveLocalUserSettings,
} from "@/src/settings/userSettingsStorage";
import { httpClient } from "@/src/api/httpClient";
import { getSettings, updateSettings } from "@/src/api/settingsApi";
import { isPermanentMutationError } from "@/src/log-entries/sync";
import { reportHandledError } from "@/src/observability/sentry";
import { appStorage } from "@/src/storage/keys";
import { readLogEntries } from "@/src/storage/logEntries";
import { registerManagedKey } from "@/src/storage/health";
import { useAuthStore } from "@/src/stores/auth";
import { getIsOnline, useConnectivityStore } from "@/src/stores/connectivity";

/**
 * User-settings store (Zustand).
 *
 * Mirrors the Nuxt user-settings store: local device settings overlaid by
 * server truth while authenticated. Server-backed fields
 * (`dailyVerseCountGoal`, `lookBackDate`, `preferredBibleVersion`,
 * `preferredBibleApp`, ...) refresh from the API. Components subscribe
 * via `useSettingsValue()` and mutate via `userSettingsActions`.
 */

export type UserSettingsState =
  | { status: "loading" }
  | { status: "ready"; settings: LocalUserSettings; isRefreshingFromServer: boolean };

type UserSettingsStore = {
  state: UserSettingsState;
  /**
   * Whether the user has waved off the "start fresh" prompt shown when the
   * whole Bible has been read. Deliberately NOT persisted: web backs this with
   * sessionStorage, so the prompt returns on a fresh launch. Persisting it
   * would also mean a new storage key, and therefore a schema migration, for
   * something that only needs to survive the current session.
   */
  readingTrackerResetDelayed: boolean;
  /**
   * An earlier tracker start date to offer after signing in to an account that
   * already had entries: the date of the oldest entry this device brought along
   * that the account's own date hides. Persisted, since it can't be recomputed
   * once those entries are uploaded.
   */
  trackerStartOffer: string | null;
  /** Resolves true once the server's settings were applied. */
  refreshFromServer: () => Promise<boolean>;
  setLocalSettings: (partial: Partial<LocalUserSettings>) => Promise<void>;
  updateServerSettings: (partial: Partial<ServerUserSettings>) => Promise<boolean>;
  dismissReadingTrackerReset: () => void;
  dismissTrackerStartOffer: () => Promise<void>;
};

function applyServerTruth(local: LocalUserSettings, server: ServerUserSettings): LocalUserSettings {
  return {
    ...local,
    dailyVerseCountGoal: server.dailyVerseCountGoal ?? local.dailyVerseCountGoal,
    lookBackDate: server.lookBackDate ?? local.lookBackDate,
    // A version this build doesn't know (added server-side later) is ignored.
    preferredBibleVersion:
      server.preferredBibleVersion && isBibleVersionKey(server.preferredBibleVersion)
        ? server.preferredBibleVersion
        : local.preferredBibleVersion,
    passageNoteTagSortOrder: server.passageNoteTagSortOrder ?? local.passageNoteTagSortOrder,
    includeDeuterocanonical: server.includeDeuterocanonical ?? local.includeDeuterocanonical,
    // `null` means the account has no app yet: keep this device's (see `uploadDeviceBibleApp`).
    preferredBibleApp: server.preferredBibleApp || local.preferredBibleApp,
  };
}

function shallowEqualReadingSettings(a: LocalUserSettings, b: LocalUserSettings): boolean {
  return (
    a.dailyVerseCountGoal === b.dailyVerseCountGoal &&
    a.lookBackDate === b.lookBackDate &&
    a.preferredBibleVersion === b.preferredBibleVersion &&
    a.preferredBibleApp === b.preferredBibleApp &&
    a.passageNoteTagSortOrder === b.passageNoteTagSortOrder &&
    a.includeDeuterocanonical === b.includeDeuterocanonical
  );
}

function isAuthenticated(): boolean {
  return useAuthStore.getState().state.status === "authenticated";
}

/**
 * Settings fields written since the last time this store and disk agreed.
 *
 * A failed read hydrates the store with `DEFAULT_LOCAL_USER_SETTINGS` while the
 * user's real settings sit intact on disk, and quarantines the key so nothing
 * saves. Recovering by taking either side wholesale is wrong in both directions:
 * disk-wins discards choices the user made during the outage, memory-wins
 * promotes hydration defaults — a look-back date silently reset to today — into
 * durable truth. So we remember which fields were actually written and overlay
 * only those onto disk.
 */
const dirtyFields = new Set<keyof LocalUserSettings>();

function markDirty(keys: Iterable<keyof LocalUserSettings>): void {
  for (const key of keys) dirtyFields.add(key);
}

/**
 * Fields the server changed. Diffed rather than assumed, because only the values
 * that actually moved represent a decision worth preserving over disk.
 */
function changedFields(
  before: LocalUserSettings,
  after: LocalUserSettings
): (keyof LocalUserSettings)[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]) as Set<
    keyof LocalUserSettings
  >;
  return [...keys].filter((key) => before[key] !== after[key]);
}

function dirtyOverlay(settings: LocalUserSettings): Partial<LocalUserSettings> {
  const overlay: Record<string, unknown> = {};
  for (const key of dirtyFields) overlay[key] = settings[key];
  return overlay as Partial<LocalUserSettings>;
}

/**
 * Persist, and on success forget the fields that write put on disk — the set
 * tracks "written but not known to be stored", so it must not grow unbounded
 * across a healthy session or a later outage would take memory wholesale.
 *
 * Only the fields dirty when the write was issued are cleared; anything marked
 * while it was in flight is not covered by this write and stays dirty until its
 * own write lands.
 */
async function persistSettings(settings: LocalUserSettings): Promise<void> {
  const written = [...dirtyFields];
  const saved = await saveLocalUserSettings(settings);
  if (!saved) return;
  for (const key of written) dirtyFields.delete(key);
}

/**
 * Whether this session's tracker start date has been settled against the
 * account's. Until it has, the local date is the only record of the one a guest
 * was using, and their entries must not be uploaded: an account with no entries
 * is how `settleTrackerStart` recognizes a new one.
 */
let trackerStartSettled = false;

/** Bumped when a session ends, so a late response can't touch the next one. */
let sessionEpoch = 0;

async function setTrackerStartOffer(offer: string | null): Promise<void> {
  if (useUserSettingsStore.getState().trackerStartOffer === offer) return;
  useUserSettingsStore.setState({ trackerStartOffer: offer });
  if (offer) await appStorage.set("trackerStartOffer", offer);
  else await appStorage.remove("trackerStartOffer");
}

/**
 * Decide whose tracker start date wins at sign-in, returning the server
 * settings to apply.
 *
 * A new account's date defaults to the day it was created, so taking it as-is
 * hides everything a guest read before signing up. When entries waiting to
 * upload would be hidden that way, an account with no entries of its own takes
 * the guest's date. One that has entries keeps its date, which may be a
 * deliberate fresh start, and the user is offered the earlier one instead.
 *
 * Throws when it can't tell (network, unreadable storage); the caller then
 * leaves everything as it was, to be settled on a later attempt.
 */
async function settleTrackerStart(
  localDate: string,
  server: ServerUserSettings
): Promise<{ server: ServerUserSettings; offer: string | null }> {
  const serverDate = server.lookBackDate;
  if (!serverDate || localDate >= serverDate) return { server, offer: null };

  const stored = await readLogEntries();
  if (stored.status === "unreadable") throw new Error("log_entries_unreadable");
  const hiddenDates = (stored.status === "ok" ? stored.value : [])
    .filter((e) => !e.id && e.date >= localDate && e.date < serverDate)
    .map((e) => e.date)
    .sort();
  const earliest = hiddenDates[0];
  if (!earliest) return { server, offer: null };

  const remote: unknown = await fetchLogEntries(httpClient);
  if (!Array.isArray(remote)) throw new Error("log_entries_unexpected_payload");
  if (remote.length === 0) {
    try {
      return { server: await updateSettings({ lookBackDate: localDate }), offer: null };
    } catch (err) {
      // A date the server will never accept must not block the upload forever.
      if (!isPermanentMutationError(err)) throw err;
      reportHandledError(err, { op: "userSettings.keepTrackerStart" });
    }
  }
  return { server, offer: earliest };
}

/**
 * The reading app used to live only on each device. When the account has none
 * yet, send this device's choice so the reader's other devices pick it up.
 * Best effort: the server refuses an app that lacks the stored translation,
 * and then the choice stays on this device, where reading links say when they
 * open elsewhere.
 */
// TECH-DEBT(legacy-unsupported-reading-pairs): remove once device-only choices have been uploaded.
async function uploadDeviceBibleApp(
  server: ServerUserSettings,
  state: UserSettingsState
): Promise<ServerUserSettings> {
  if (server.preferredBibleApp !== null || state.status !== "ready") return server;
  const app = state.settings.preferredBibleApp;
  if (!app) return server;
  try {
    return await updateSettings({ preferredBibleApp: app });
  } catch {
    return server; // Retried on the next refresh.
  }
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Fetch the account's settings with `load` and apply them over the local ones.
 * Resolves false, changing nothing, when that wasn't possible; rethrows only a
 * permanent rejection, which retrying `load` can't fix.
 */
async function applyFromServer(load: () => Promise<ServerUserSettings>): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  if (!isAuthenticated() || getIsOnline() !== true) return false;
  const { getState: get, setState: set } = useUserSettingsStore;
  const ready = get().state;
  if (ready.status !== "ready") return false;

  const epoch = sessionEpoch;
  const run: Promise<boolean> = (async () => {
    set({ state: { ...ready, isRefreshingFromServer: true } });
    try {
      let server = await load();
      if (epoch !== sessionEpoch) return false;
      server = await uploadDeviceBibleApp(server, get().state);
      if (epoch !== sessionEpoch) return false;
      if (!trackerStartSettled) {
        const settled = await settleTrackerStart(ready.settings.lookBackDate, server);
        if (epoch !== sessionEpoch) return false;
        server = settled.server;
        if (settled.offer) await setTrackerStartOffer(settled.offer);
        trackerStartSettled = true;
      }
      const before = get().state;
      if (before.status === "ready") {
        const next = applyServerTruth(before.settings, server);
        if (!shallowEqualReadingSettings(next, before.settings)) {
          markDirty(changedFields(before.settings, next));
          set({ state: { ...before, settings: next } });
          await persistSettings(next);
        }
      }
      return true;
    } catch (err) {
      // Network or API error: keep local settings, fail gracefully.
      reportHandledError(err, { op: "userSettings.refreshFromServer" });
      if (isPermanentMutationError(err)) throw err;
      return false;
    } finally {
      const after = get().state;
      if (after.status === "ready") set({ state: { ...after, isRefreshingFromServer: false } });
    }
  })().finally(() => {
    if (refreshInFlight === run) refreshInFlight = null;
  });
  refreshInFlight = run;
  return run;
}

export const useUserSettingsStore = create<UserSettingsStore>((set, get) => ({
  state: { status: "loading" },
  readingTrackerResetDelayed: false,
  trackerStartOffer: null,

  dismissTrackerStartOffer: () => setTrackerStartOffer(null),

  dismissReadingTrackerReset() {
    set({ readingTrackerResetDelayed: true });
  },

  async setLocalSettings(partial) {
    const current = get().state;
    if (current.status !== "ready") return;
    const next = { ...current.settings, ...partial };
    // Keyed on what the caller asked to set, not on what changed: choosing the
    // value that happens to match the hydration default is still a choice.
    markDirty(Object.keys(partial) as (keyof LocalUserSettings)[]);
    set({ state: { ...current, settings: next } });
    await persistSettings(next);
  },

  async refreshFromServer() {
    if (get().state.status !== "ready") return false;
    // The first pull of a session has more to settle than settings alone.
    if (!trackerStartSettled) return ensureTrackerStartSettled();
    try {
      return await applyFromServer(getSettings);
    } catch {
      return false; // already reported
    }
  },

  async updateServerSettings(partial) {
    if (!isAuthenticated() || getIsOnline() !== true) return false;
    const current = get().state;
    if (current.status !== "ready") return false;
    try {
      const updated = await updateSettings(partial);
      const next = applyServerTruth(current.settings, updated);
      if (partial.lookBackDate !== undefined) {
        // The user just chose a date, which answers any outstanding offer.
        await setTrackerStartOffer(null);
      } else if (!trackerStartSettled) {
        // The response carries the account's date too; see `trackerStartSettled`.
        next.lookBackDate = current.settings.lookBackDate;
      }
      markDirty(changedFields(current.settings, next));
      set({ state: { status: "ready", settings: next, isRefreshingFromServer: false } });
      await persistSettings(next);
      return true;
    } catch (err) {
      reportHandledError(err, { op: "userSettings.updateServerSettings" });
      return false;
    }
  },
}));

/**
 * The server-backed settings a signed-out user can stage. `lookBackDate` is
 * deliberately absent: pushing it over an existing account's tracker start
 * could hide that account's prior progress, so `settleTrackerStart` decides
 * whose date wins instead.
 */
export type PendingServerPushField =
  "dailyVerseCountGoal" | "preferredBibleVersion" | "preferredBibleApp" | "includeDeuterocanonical";

const PENDING_SERVER_PUSH_FIELDS: readonly PendingServerPushField[] = [
  "dailyVerseCountGoal",
  "preferredBibleVersion",
  "preferredBibleApp",
  "includeDeuterocanonical",
];

function isPendingServerPushField(key: string): key is PendingServerPushField {
  return (PENDING_SERVER_PUSH_FIELDS as readonly string[]).includes(key);
}

async function loadPendingServerPush(): Promise<PendingServerPushField[]> {
  const stored = await appStorage.get("settingsPendingServerPush");
  return Array.isArray(stored) ? stored.filter(isPendingServerPushField) : [];
}

/**
 * Stage a setting chosen while signed out (in the onboarding wizard or the
 * Reading settings screen) and record it to be pushed — not overwritten — the
 * next time this device signs in. Kept distinct from `setLocalSettings` so
 * signed-in edits are unaffected by construction.
 *
 * Not a repurposing of `dirtyFields`: that set is cleared the instant a value
 * lands on disk and exists only for crash-safe recovery across a storage
 * outage, not for surviving from "chosen as a guest" to "account created days
 * later." This uses its own disk-persisted field list instead.
 */
async function setLocalSettingsWithPendingSync(partial: Partial<LocalUserSettings>): Promise<void> {
  await useUserSettingsStore.getState().setLocalSettings(partial);
  const staged = new Set(await loadPendingServerPush());
  for (const key of Object.keys(partial)) {
    if (isPendingServerPushField(key)) staged.add(key);
  }
  await appStorage.set("settingsPendingServerPush", [...staged]);
}

/**
 * The settings to start this launch with.
 *
 * With nothing usable stored, the defaults are derived from the reading log and
 * persisted at once. Left unpersisted, the default look-back date would be
 * recomputed as "today" on every launch — a guest who never touched a setting
 * would see each day's relaunch hide everything read before it.
 *
 * An unreadable backend is different: the real settings are probably still on
 * disk, so the defaults stay in memory only, and `rehydrateFromDisk` merges the
 * stored values back once the key can be read.
 */
async function hydrateLocalSettings(): Promise<LocalUserSettings> {
  const stored = await readLocalUserSettings();
  if (stored.status === "ok") return stored.value;
  if (stored.status === "unreadable") return DEFAULT_LOCAL_USER_SETTINGS;

  const entries = await readLogEntries();
  // Anchoring to "today" because the log couldn't be read would pin exactly
  // the date this exists to avoid; derive again next launch instead.
  if (entries.status === "unreadable") return deriveDefaultSettings([]);
  const settings = deriveDefaultSettings(entries.status === "ok" ? entries.value : []);
  await saveLocalUserSettings(settings);
  return settings;
}

/**
 * A brand-new account's server defaults would otherwise arrive a moment after
 * sign-in and silently overwrite whatever the user staged while signed out
 * (`refreshFromServer` is server-wins). Pushing first, and applying the push's
 * response in place of that pull, makes the user's real choices the ones that
 * land. A push that fails in transit stays staged for the next attempt.
 */
async function pushPendingSettingsOrRefresh(): Promise<boolean> {
  const pending = await loadPendingServerPush();
  const current = useUserSettingsStore.getState().state;
  if (pending.length > 0 && current.status === "ready") {
    // Only what was staged. Never `lookBackDate` (see
    // `PendingServerPushField`). The app and translation go in one
    // request, so the server checks them as the pair they are.
    const partial: Partial<ServerUserSettings> = Object.fromEntries(
      pending
        .map((field) => [field, current.settings[field]] as const)
        .filter(([, value]) => value !== "")
    );
    try {
      if (!(await applyFromServer(() => updateSettings(partial)))) return false;
      await appStorage.remove("settingsPendingServerPush");
      return true;
    } catch {
      // Rejected for good (already reported): give up on it and pull instead.
      await appStorage.remove("settingsPendingServerPush");
    }
  }
  return applyFromServer(getSettings);
}

let settleInFlight: Promise<boolean> | null = null;

/**
 * Resolves true once this session's tracker start date is settled, doing the
 * sign-in settings sync first if it hasn't happened. The log-entry queue awaits
 * this before uploading (see `trackerStartSettled`); on false it must hold off.
 */
export async function ensureTrackerStartSettled(): Promise<boolean> {
  if (trackerStartSettled) return true;
  if (!isAuthenticated() || getIsOnline() !== true) return false;
  if (settleInFlight) return settleInFlight;

  const run: Promise<boolean> = (async () => {
    try {
      await settingsHydrated();
      await pushPendingSettingsOrRefresh();
      return trackerStartSettled;
    } catch {
      return false; // already reported
    }
  })().finally(() => {
    if (settleInFlight === run) settleInFlight = null;
  });
  settleInFlight = run;
  return run;
}

/** On launch the log store is often ready to sync before settings have loaded. */
function settingsHydrated(): Promise<void> {
  if (useUserSettingsStore.getState().state.status === "ready") return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useUserSettingsStore.subscribe((s) => {
      if (s.state.status !== "ready") return;
      unsubscribe();
      resolve();
    });
  });
}

let initialized = false;

/** Hydrate local settings, then refresh from server when authenticated + online. */
export function initUserSettings(): void {
  if (initialized) return;
  initialized = true;

  registerManagedKey(appStorage.keyName("userSettings"), rehydrateFromDisk);

  void (async () => {
    const local = await hydrateLocalSettings();
    const offer = await appStorage.get("trackerStartOffer");
    useUserSettingsStore.setState({
      trackerStartOffer: typeof offer === "string" ? offer : null,
      state: { status: "ready", settings: local, isRefreshingFromServer: false },
    });
    // Covers the app being killed between account creation and the push
    // landing: a cold boot straight into `authenticated` sees no live
    // unauthenticated→authenticated transition, so it must make this same
    // push-vs-pull check itself rather than pulling unconditionally.
    void ensureTrackerStartSettled();
  })();

  const tryRefresh = () => {
    if (!isAuthenticated() || getIsOnline() !== true) return;
    if (trackerStartSettled) void useUserSettingsStore.getState().refreshFromServer();
    else void ensureTrackerStartSettled();
  };

  let wasOnline = getIsOnline();
  useConnectivityStore.subscribe((s) => {
    if (s.isOnline === true && wasOnline !== true) tryRefresh();
    wasOnline = s.isOnline;
  });
  let wasAuthenticated = isAuthenticated();
  useAuthStore.subscribe(() => {
    const nowAuthenticated = isAuthenticated();
    if (wasAuthenticated && !nowAuthenticated) {
      // A session just ended (explicit logout or automatic token invalidation
      // — both flow through this same status change). Dirty-field tracking is
      // scoped to that session; a different account may sign in next without
      // an app restart, and must not inherit unsaved fields that were never
      // theirs.
      dirtyFields.clear();
      trackerStartSettled = false;
      sessionEpoch += 1;
      refreshInFlight = null;
      settleInFlight = null;
      void setTrackerStartOffer(null);
    }
    wasAuthenticated = nowAuthenticated;
    tryRefresh();
  });
}

/**
 * Merge the stored settings back into memory once the backend answers again.
 *
 * Disk is the base and only `dirtyFields` are overlaid, so an untouched
 * hydration default never overwrites a real stored value while a setting the
 * user actually chose during the outage survives. Re-reading is safe here, and
 * *only* here, because this consumes the value it reads — the merge runs in the
 * continuation immediately after the `await`. See the invariant in
 * `storage/health.ts`.
 */
async function rehydrateFromDisk(): Promise<void> {
  const disk = await readLocalUserSettings();
  if (disk.status === "unreadable") return; // still broken; stay degraded

  const current = useUserSettingsStore.getState().state;
  if (current.status !== "ready") return;

  // `absent`/`corrupt` mean there is nothing worth merging; re-persisting what
  // is in memory is what gets this key writing again.
  const merged =
    disk.status === "ok" ? { ...disk.value, ...dirtyOverlay(current.settings) } : current.settings;

  useUserSettingsStore.setState({ state: { ...current, settings: merged } });
  await persistSettings(merged);
}

/**
 * The current settings object, or `null` while hydrating. The reference only
 * changes when a setting actually changes, so consumers don't re-render when
 * `isRefreshingFromServer` toggles during background refreshes.
 */
export function useSettingsValue(): LocalUserSettings | null {
  return useUserSettingsStore((s) => (s.state.status === "ready" ? s.state.settings : null));
}

/** The current settings, or `null` while hydrating (non-reactive, for event handlers). */
export function getSettingsSnapshot(): LocalUserSettings | null {
  const { state } = useUserSettingsStore.getState();
  return state.status === "ready" ? state.settings : null;
}

/** Whether the reader's canon includes the deuterocanonical books (non-reactive). */
export function getIncludeDeuterocanonical(): boolean {
  const { state } = useUserSettingsStore.getState();
  return state.status === "ready" && state.settings.includeDeuterocanonical === true;
}

export function useIncludeDeuterocanonical(): boolean {
  return useUserSettingsStore(
    (s) => s.state.status === "ready" && s.state.settings.includeDeuterocanonical === true
  );
}

/**
 * Store actions, stable for the lifetime of the app — safe to use directly in
 * event handlers without subscribing the component to any store state.
 */
export const userSettingsActions = {
  setLocalSettings: (partial: Partial<LocalUserSettings>) =>
    useUserSettingsStore.getState().setLocalSettings(partial),
  setLocalSettingsWithPendingSync,
  updateServerSettings: (partial: Partial<ServerUserSettings>) =>
    useUserSettingsStore.getState().updateServerSettings(partial),
  refreshFromServer: () => useUserSettingsStore.getState().refreshFromServer(),
  dismissReadingTrackerReset: () => useUserSettingsStore.getState().dismissReadingTrackerReset(),
  dismissTrackerStartOffer: () => useUserSettingsStore.getState().dismissTrackerStartOffer(),
};

export function getDefaultLocalUserSettingsForTest(): LocalUserSettings {
  return DEFAULT_LOCAL_USER_SETTINGS;
}
