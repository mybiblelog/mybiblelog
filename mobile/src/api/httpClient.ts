import type { ApiResponse, HttpClient } from "@mybiblelog/shared";
import { getApiOrigin } from "@/src/api/apiBase";
import { getAppVersion, getPlatform } from "@/src/api/appSupportApi";
import { ApiError, parseApiErrorBody } from "@/src/api/apiError";
import { fetchWithTimeout } from "@/src/api/fetchWithTimeout";
import { getAuthToken, reportUnauthorized } from "@/src/stores/auth";
import { reportApiReachability } from "@/src/stores/connectivity";
import { reportEmailVerificationRequired } from "@/src/stores/emailVerification";

/**
 * Mobile implementation of the shared `HttpClient` port (see
 * `shared/http-client.ts`), mirroring `nuxt/plugins/http.ts`.
 *
 * Shared data-access functions (`shared/log-entries-api`, etc.) call this with
 * paths that already include `/api` (e.g. `/api/log-entries`), so we prepend the
 * API origin (without `/api`). The bearer token is read from the auth store, and
 * non-OK responses are parsed into a typed `ApiError`.
 *
 * Every request also reports whether the API answered (`reportApiReachability`),
 * which is what lets the UI say "server unavailable" instead of blaming the
 * user's network — and lets a recovered server clear that state immediately
 * rather than waiting for the auth store's next backoff tick.
 *
 * `createHttpClient({ useSession: false })` builds a client for calls made
 * outside the session (the auth endpoints): it sends only the token passed in
 * and leaves reachability reporting alone.
 */

type Method = "GET" | "POST" | "PATCH" | "DELETE";

type HttpClientOptions = { useSession: true } | { useSession: false; token?: string };

async function request<T>(
  options: HttpClientOptions,
  method: Method,
  path: string,
  body?: unknown
): Promise<ApiResponse<T>> {
  const reportReachability = (reachable: boolean) => {
    if (options.useSession) reportApiReachability(reachable);
  };

  const headers: Record<string, string> = { Accept: "application/json" };
  // Used by the API to record which platform(s) and app version a user is on
  // (see `api/http/helpers/platform.ts`). `getPlatform()` yields the lowercase
  // `android`/`ios` values the API's platform allowlist expects.
  const platform = getPlatform();
  if (platform) headers["X-Platform"] = platform;
  const appVersion = getAppVersion();
  if (appVersion) headers["X-App-Version"] = appVersion;
  const token = options.useSession ? getAuthToken() : options.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetchWithTimeout(`${getApiOrigin()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // A rejected fetch means a transport-level failure (server unreachable,
    // DNS, TLS) or a timeout (`AbortError`). The platform surfaces these as raw
    // native exceptions (e.g. Android's `java.io.IOException`), which must never
    // reach the UI — normalize them to a typed, translatable `network_error`.
    reportReachability(false);
    throw new ApiError({ code: "network_error", errors: [] });
  }

  // A 4xx is a coherent answer (the API is up and talking to us); a 5xx means it
  // can't serve the app, which reads to the user as the server being down.
  reportReachability(res.status < 500);

  const json = (await res.json().catch(() => undefined)) as
    { data?: unknown; meta?: unknown } | undefined;

  if (!res.ok) {
    // The token may have expired mid-session; have the auth store verify it.
    if (res.status === 401 && options.useSession) reportUnauthorized();
    const payload = parseApiErrorBody(json);
    if (
      res.status === 403 &&
      options.useSession &&
      token &&
      payload.errors.some((detail) => detail.code === "verify_email")
    ) {
      reportEmailVerificationRequired(token);
    }
    throw new ApiError(payload, res.status);
  }

  return { data: json?.data as T, meta: json?.meta };
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  return {
    get: <T = unknown>(path: string) => request<T>(options, "GET", path),
    post: <T = unknown>(path: string, body?: unknown) => request<T>(options, "POST", path, body),
    patch: <T = unknown>(path: string, body?: unknown) => request<T>(options, "PATCH", path, body),
    delete: <T = unknown>(path: string) => request<T>(options, "DELETE", path),
  };
}

export const httpClient = createHttpClient({ useSession: true });
