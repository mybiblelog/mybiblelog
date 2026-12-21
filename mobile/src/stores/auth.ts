import { AppState } from "react-native";
import { create } from "zustand";
import {
  type AuthSession,
  clearAuthSession,
  clearLastLoggedInEmail,
  loadLastLoggedInEmail,
  readAuthSession,
  saveAuthSession,
  saveLastLoggedInEmail,
} from "@/src/auth/authStorage";
import { isApiAnswer, probeStoredToken } from "@/src/auth/tokenValidation";
import { getApiBaseUrl } from "@/src/api/apiBase";
import type { ParsedApiErrorPayload } from "@mybiblelog/shared";
import { fetchWithTimeout } from "@/src/api/fetchWithTimeout";
import { emailPasswordLogin, googleIdTokenLogin } from "@/src/api/authApi";
import { signOutGoogle } from "@/src/auth/googleSignIn";
import { reportHandledError } from "@/src/observability/sentry";
import {
  getIsOnline,
  reportApiReachability,
  resetApiReachability,
  useConnectivityStore,
} from "@/src/stores/connectivity";

/**
 * Auth store (Zustand).
 *
 * Replaces `AuthProvider`. Mirrors the Nuxt auth store: it owns the session and
 * exposes the token so other stores and the HTTP adapter can read it outside of
 * React via `getAuthToken()`. The `useAuth()` hook preserves the previous
 * provider contract (`{ state, ...actions }`) so consumers only change imports.
 *
 * The stored session is verified in the background, never in front of the user:
 * hydration trusts the token on disk, and only an authoritative rejection from
 * `probeStoredToken` (see `src/auth/tokenValidation.ts`) may clear it. An
 * unreachable or broken server leaves the user signed in and schedules a retry.
 */

/**
 * `lastLoggedInEmail` is the account this device last signed in to, kept until
 * the user logs out on purpose, so a session lost any other way (expired,
 * revoked, keychain wiped) reads as "you were signed out", not "no account".
 * `reason: "unavailable"` marks a keychain that refused the read: the session
 * is probably still there, so the UI must not claim it ended.
 */
export type AuthState =
  | { status: "loading" }
  | {
      status: "unauthenticated";
      lastLoggedInEmail?: string | null;
      reason?: "unavailable";
    }
  | { status: "authenticated"; session: AuthSession };

type AuthStore = {
  state: AuthState;
  finishGoogleLogin: (idToken: string, locale?: string) => Promise<{ ok: true } | { ok: false }>;
  loginWithEmailPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: true } | { ok: false; error: ParsedApiErrorPayload }>;
  /**
   * Persists a session from a token + email obtained by the code-based flows
   * (verify email, reset password, change email), which return a native token
   * directly rather than going through the login endpoint.
   */
  establishSession: (token: string, email: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthStore>((set, get) => ({
  state: { status: "loading" },

  finishGoogleLogin: async (idToken, locale) => {
    if (typeof idToken !== "string" || idToken.length === 0) return { ok: false };
    const result = await googleIdTokenLogin(idToken, locale);
    if (!result) return { ok: false };
    // The login endpoints bypass `httpClient`, so nothing else reports this —
    // and a returned token is proof the API answered.
    reportApiReachability(true);
    const session: AuthSession = { token: result.token, user: { email: result.email } };
    await saveLastLoggedInEmail(session.user.email);
    await saveAuthSession(session);
    set({ state: { status: "authenticated", session } });
    return { ok: true };
  },

  loginWithEmailPassword: async (email, password) => {
    const result = await emailPasswordLogin(email, password);
    if (!result.ok) return { ok: false, error: result.error };
    reportApiReachability(true);
    const session: AuthSession = { token: result.token, user: { email: result.email } };
    await saveLastLoggedInEmail(session.user.email);
    await saveAuthSession(session);
    set({ state: { status: "authenticated", session } });
    return { ok: true };
  },

  establishSession: async (token, email) => {
    // Reached via the code-based flows, which have just had a token issued.
    reportApiReachability(true);
    const session: AuthSession = { token, user: { email } };
    await saveLastLoggedInEmail(session.user.email);
    await saveAuthSession(session);
    set({ state: { status: "authenticated", session } });
  },

  logout: async () => {
    const current = get().state;
    // Drop any pending verification so it can't fire against a torn-down session,
    // and make sure nothing re-reads the keychain and signs the user back in.
    cancelRetry();
    loggedOutThisSession = true;
    sessionUnreadable = false;
    // The reachability verdict was measured for this session; it must not
    // outlive it and mislead the next one.
    resetApiReachability();
    try {
      if (current.status === "authenticated") {
        await fetchWithTimeout(`${getApiBaseUrl()}/auth/logout`, {
          method: "POST",
          headers: { Accept: "application/json", Authorization: `Bearer ${current.session.token}` },
        });
      }
    } catch {
      // ignore logout network errors; local logout still proceeds
    }
    await signOutGoogle();
    // A keychain that refuses the delete leaves the token on disk, so retry once
    // before giving up. `loggedOutThisSession` is the backstop either way.
    const cleared = (await clearAuthSession()) || (await clearAuthSession());
    if (!cleared) {
      reportHandledError(new Error("auth_session_delete_failed"), { op: "auth.logout" });
    }
    await clearLastLoggedInEmail();
    set({ state: { status: "unauthenticated" } });
  },
}));

/** Synchronous token accessor for the HTTP adapter and store actions. */
export function getAuthToken(): string | null {
  const s = useAuthStore.getState().state;
  return s.status === "authenticated" ? s.session.token : null;
}

let initialized = false;

/** Backoff between verification attempts while the server can't give an answer. */
const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000, 900_000];
/**
 * Floor between probes for event-driven triggers. NetInfo flaps on handovers
 * and iOS reports `active` every time a notification shade is dismissed, so
 * without this a bad network could probe continuously.
 */
const MIN_PROBE_INTERVAL_MS = 15_000;
const JITTER_RATIO = 0.2;

/**
 * Delays for re-reading a session the keychain refused. Short and fixed, not the
 * network ladder: this is a local read, there is no server to overload, and the
 * condition usually clears the moment the device is unlocked.
 */
const STORAGE_RETRY_DELAYS_MS = [250, 1_000, 3_000];

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let probeInFlight: Promise<void> | null = null;
let hydrateInFlight: Promise<void> | null = null;
let lastProbeStartedAt = 0;
/** The stored session exists but the keychain wouldn't hand it over. */
let sessionUnreadable = false;
/** Once the user signs out, no later read may sign them back in. */
let loggedOutThisSession = false;

/**
 * Hydrate the session from storage and verify it in the background. Re-verifies
 * on the offline→online transition and when the app returns to the foreground.
 */
export function initAuth(): void {
  if (initialized) return;
  initialized = true;

  void hydrateAndValidate();

  let wasOnline = getIsOnline();
  useConnectivityStore.subscribe((s) => {
    const isOnline = s.isOnline;
    if (isOnline === true && wasOnline !== true) {
      if (sessionUnreadable) void hydrateAndValidate();
      else tryRevalidateNow("edge");
    }
    wasOnline = isOnline;
  });

  AppState.addEventListener("change", (next) => {
    if (next === "active") {
      // Returning to the foreground is the signal that the device was unlocked,
      // which is exactly when a previously unreadable keychain becomes readable.
      // Deliberately not routed through `tryRevalidateNow`: that path bails out
      // (and cancels the retry) whenever the store isn't `authenticated`.
      if (sessionUnreadable) {
        void hydrateAndValidate();
        return;
      }
      tryRevalidateNow("edge");
      return;
    }
    // Timers are unreliable while the app is suspended; drop the pending one but
    // keep the backoff level, since foreground/online edges will re-arm it.
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  });
}

function hydrateAndValidate(): Promise<void> {
  if (hydrateInFlight) return hydrateInFlight;
  hydrateInFlight = hydrate().finally(() => {
    hydrateInFlight = null;
  });
  return hydrateInFlight;
}

async function hydrate(): Promise<void> {
  if (loggedOutThisSession) return;

  try {
    // Only a keychain that actually threw is retried, so a normal launch pays
    // nothing. Each attempt is cheap and local; three of them cover the usual
    // "app started before the device was unlocked" window.
    let read = await readAuthSession();
    for (const delay of STORAGE_RETRY_DELAYS_MS) {
      if (read.status !== "unreadable") break;
      await sleep(delay);
      if (loggedOutThisSession) return;
      read = await readAuthSession();
    }

    if (read.status === "unreadable") {
      // The token is almost certainly still on disk, so nothing is cleared here.
      // We just can't use it yet; the foreground/online listeners will try again.
      sessionUnreadable = true;
      reportHandledError(new Error("auth_session_unreadable"), { op: "auth.hydrate" });
      useAuthStore.setState({
        state: {
          status: "unauthenticated",
          reason: "unavailable",
          lastLoggedInEmail: await loadLastLoggedInEmailSafely(),
        },
      });
      return;
    }

    sessionUnreadable = false;

    if (read.status === "absent") {
      const lastEmail = await loadLastLoggedInEmail();
      useAuthStore.setState({
        state: { status: "unauthenticated", lastLoggedInEmail: lastEmail ?? undefined },
      });
      return;
    }

    // Trust the stored token immediately: verification can only ever downgrade
    // this, and awaiting it would hold the whole app in `loading` behind a request
    // to a server that may be down.
    const session = read.session;
    useAuthStore.setState({ state: { status: "authenticated", session } });

    if (getIsOnline() === false) {
      scheduleRetry();
      return;
    }
    void revalidate(session);
  } catch (err) {
    // Anything unexpected (a throw from storage or the last-email read) must
    // not become an unhandled rejection on this fire-and-forget path; fall
    // back to a safe unauthenticated state rather than leaving `loading` stuck.
    reportHandledError(err, { op: "auth.hydrate" });
    useAuthStore.setState({
      state: { status: "unauthenticated", lastLoggedInEmail: await loadLastLoggedInEmailSafely() },
    });
  }
}

async function loadLastLoggedInEmailSafely(): Promise<string | null> {
  try {
    return await loadLastLoggedInEmail();
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function revalidate(session: AuthSession): Promise<void> {
  if (probeInFlight) return probeInFlight;

  lastProbeStartedAt = Date.now();
  probeInFlight = (async () => {
    const validation = await probeStoredToken(session.token);
    reportApiReachability(isApiAnswer(validation));

    if (validation.result === "invalid") {
      // The only path that may destroy a session.
      resetApiReachability();
      await clearAuthSession();
      await saveLastLoggedInEmail(session.user.email);
      useAuthStore.setState({
        state: { status: "unauthenticated", lastLoggedInEmail: session.user.email },
      });
      cancelRetry();
      return;
    }

    ensureAuthenticated(session);
    if (validation.result === "valid") cancelRetry();
    else scheduleRetry();
  })()
    .catch((err) => {
      reportHandledError(err, { op: "auth.revalidate" });
    })
    .finally(() => {
      probeInFlight = null;
    });

  return probeInFlight;
}

/**
 * Write `authenticated` only when it actually changes. `logEntries`, `offlineNotes`
 * and `userSettings` all subscribe to this store without a selector and kick off
 * network work on every notification, so a fresh object per probe would fan a
 * burst of requests out on every retry tick.
 */
function ensureAuthenticated(session: AuthSession): void {
  const current = useAuthStore.getState().state;
  if (current.status === "authenticated" && current.session.token === session.token) return;
  useAuthStore.setState({ state: { status: "authenticated", session } });
}

function scheduleRetry(): void {
  if (retryTimer) return;
  const base = RETRY_DELAYS_MS[Math.min(retryAttempt, RETRY_DELAYS_MS.length - 1)]!;
  // Jitter so a fleet of devices doesn't synchronize on a recovering server.
  const delay = base * (1 + (Math.random() * 2 - 1) * JITTER_RATIO);
  retryAttempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    tryRevalidateNow("timer");
  }, delay);
}

/** Only an authoritative answer resets the backoff, so flapping can't reset it. */
function cancelRetry(): void {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  retryAttempt = 0;
}

/**
 * Called by the HTTP adapter when an authenticated request gets a 401, so an
 * expired token is noticed while the app is open rather than at the next launch.
 * It only triggers the probe: a 401 from a proxy or captive portal is not
 * evidence about the token, and the probe alone may end a session.
 */
export function reportUnauthorized(): void {
  tryRevalidateNow("unauthorized");
}

function tryRevalidateNow(trigger: "timer" | "edge" | "unauthorized"): void {
  const current = useAuthStore.getState().state;
  if (current.status !== "authenticated") {
    cancelRetry();
    return;
  }
  if (getIsOnline() === false) return;
  if (probeInFlight) return;
  if (trigger === "edge" && Date.now() - lastProbeStartedAt < MIN_PROBE_INTERVAL_MS) return;
  void revalidate(current.session);
}

/** Compatibility hook preserving the previous `useAuth()` provider contract. */
export function useAuth(): AuthStore {
  return useAuthStore();
}

/** Subscribe only to the authenticated/unauthenticated boolean. */
export function useIsAuthenticated(): boolean {
  return useAuthStore((s) => s.state.status === "authenticated");
}

/**
 * The email of an account whose session ended without the user logging out, or
 * null. Drives the "you've been signed out" messaging.
 */
export function useSignedOutEmail(): string | null {
  return useAuthStore((s) =>
    s.state.status === "unauthenticated" && s.state.reason !== "unavailable"
      ? (s.state.lastLoggedInEmail ?? null)
      : null
  );
}

/** True once resolved as logged-out (false while the session is still loading). */
export function useIsUnauthenticated(): boolean {
  return useAuthStore((s) => s.state.status === "unauthenticated");
}
