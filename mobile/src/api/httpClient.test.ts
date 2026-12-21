import { ApiError } from "./apiError";

// Control the auth token the client injects.
jest.mock("@/src/stores/auth", () => ({ getAuthToken: jest.fn(), reportUnauthorized: jest.fn() }));
jest.mock("@/src/stores/connectivity", () => ({ reportApiReachability: jest.fn() }));
jest.mock("@/src/stores/emailVerification", () => ({
  reportEmailVerificationRequired: jest.fn(),
}));
jest.mock("@/src/api/appSupportApi", () => ({
  getPlatform: () => "android",
  getAppVersion: () => "1.2.3",
}));
import { getAuthToken, reportUnauthorized } from "@/src/stores/auth";
import { reportApiReachability } from "@/src/stores/connectivity";
import { reportEmailVerificationRequired } from "@/src/stores/emailVerification";
import { createHttpClient, httpClient } from "./httpClient";

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok,
    status,
    json: async () => body,
  });
}

beforeEach(() => {
  global.fetch = jest.fn();
  (getAuthToken as jest.Mock).mockReturnValue(undefined);
});

describe("httpClient", () => {
  it("prepends the API origin to the shared path", async () => {
    mockFetchOnce({ data: [] });
    await httpClient.get("/api/log-entries");
    const [url] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/log-entries");
  });

  it("injects a bearer token when one is present", async () => {
    (getAuthToken as jest.Mock).mockReturnValue("secret-token");
    mockFetchOnce({ data: {} });
    await httpClient.get("/api/me");
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer secret-token");
  });

  it("sends the platform and app version on every request", async () => {
    mockFetchOnce({ data: {} });
    await httpClient.get("/api/me");
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers["X-Platform"]).toBe("android");
    expect(init.headers["X-App-Version"]).toBe("1.2.3");
  });

  it("omits the Authorization header when there is no token", async () => {
    mockFetchOnce({ data: {} });
    await httpClient.get("/api/me");
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("serializes the body and sets Content-Type on POST", async () => {
    mockFetchOnce({ data: { id: "1" } });
    await httpClient.post("/api/log-entries", { date: "2026-06-27" });
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ date: "2026-06-27" });
  });

  it("returns parsed data and meta on success", async () => {
    mockFetchOnce({ data: { id: "1" }, meta: { total: 1 } });
    await expect(httpClient.get("/api/x")).resolves.toEqual({
      data: { id: "1" },
      meta: { total: 1 },
    });
  });

  // An expired token on an in-app request should be noticed now, not at the
  // next launch; the auth store's probe decides whether it really expired.
  it("asks the auth store to verify the session on a 401", async () => {
    mockFetchOnce({ error: { code: "unauthenticated", errors: [] } }, false, 401);
    await expect(httpClient.get("/api/me")).rejects.toMatchObject({ name: "ApiError" });
    expect(reportUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("leaves the session alone on a 401 from a non-session client", async () => {
    mockFetchOnce({ error: { code: "unauthenticated", errors: [] } }, false, 401);
    const client = createHttpClient({ useSession: false, token: "t" });
    await expect(client.get("/api/me")).rejects.toMatchObject({ name: "ApiError" });
    expect(reportUnauthorized).not.toHaveBeenCalled();
  });

  describe("when the API refuses an unverified account", () => {
    const refusal = { error: { code: "unauthorized", errors: [{ code: "verify_email" }] } };

    beforeEach(() => {
      (reportEmailVerificationRequired as jest.Mock).mockClear();
      (getAuthToken as jest.Mock).mockReturnValue("tok");
    });

    it("reports the refused session's token", async () => {
      mockFetchOnce(refusal, false, 403);
      await expect(httpClient.get("/api/log-entries")).rejects.toMatchObject({ status: 403 });
      expect(reportEmailVerificationRequired).toHaveBeenCalledWith("tok");
    });

    it("ignores other 403s and non-session clients", async () => {
      mockFetchOnce({ error: { code: "unauthorized", errors: [] } }, false, 403);
      await expect(httpClient.get("/api/x")).rejects.toMatchObject({ status: 403 });
      mockFetchOnce(refusal, false, 403);
      const client = createHttpClient({ useSession: false, token: "tok" });
      await expect(client.post("/api/auth/login")).rejects.toMatchObject({ status: 403 });
      expect(reportEmailVerificationRequired).not.toHaveBeenCalled();
    });
  });

  it("throws an ApiError parsed from a non-OK body", async () => {
    mockFetchOnce({ error: { code: "not_found", errors: [] } }, false, 404);
    await expect(httpClient.get("/api/missing")).rejects.toMatchObject({
      name: "ApiError",
      code: "not_found",
    });
  });

  it("wraps a rejected fetch (transport failure/timeout) as a network_error ApiError", async () => {
    // Simulates the platform's raw native failure, e.g. Android's
    // `java.io.IOException: unexpected end of stream`.
    (global.fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Network request failed"));
    const err = await httpClient.get("/api/x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("network_error");
  });

  it("throws unknown_error ApiError when a non-OK body is not JSON", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("not json");
      },
    });
    const err = await httpClient.get("/api/boom").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe("unknown_error");
  });
});

// Every request doubles as a reachability sample, so the UI can distinguish a
// server outage from the user's own network being down.
describe("reachability reporting", () => {
  it("reports the API as reachable on a success", async () => {
    mockFetchOnce({ data: [] });
    await httpClient.get("/api/log-entries");
    expect(reportApiReachability).toHaveBeenCalledWith(true);
  });

  it("reports the API as reachable on a 4xx — it answered", async () => {
    mockFetchOnce({ error: { code: "not_found" } }, false, 404);
    await expect(httpClient.get("/api/log-entries")).rejects.toBeInstanceOf(ApiError);
    expect(reportApiReachability).toHaveBeenCalledWith(true);
  });

  it("reports the API as unreachable on a 5xx", async () => {
    mockFetchOnce({ error: { code: "internal_server_error" } }, false, 503);
    await expect(httpClient.get("/api/log-entries")).rejects.toBeInstanceOf(ApiError);
    expect(reportApiReachability).toHaveBeenCalledWith(false);
  });

  it("reports the API as unreachable when the request never lands", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(httpClient.get("/api/log-entries")).rejects.toBeInstanceOf(ApiError);
    expect(reportApiReachability).toHaveBeenCalledWith(false);
  });
});

describe("createHttpClient({ useSession: false })", () => {
  it("sends only the token passed in, ignoring the stored one", async () => {
    (getAuthToken as jest.Mock).mockReturnValue("stored-token");
    mockFetchOnce({ data: {} });
    await createHttpClient({ useSession: false, token: "given-token" }).get("/api/me");
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBe("Bearer given-token");
  });

  it("sends no token when none is passed in", async () => {
    (getAuthToken as jest.Mock).mockReturnValue("stored-token");
    mockFetchOnce({ data: {} });
    await createHttpClient({ useSession: false }).get("/api/me");
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("does not report reachability", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new TypeError("Network request failed"));
    await expect(createHttpClient({ useSession: false }).get("/api/me")).rejects.toBeInstanceOf(
      ApiError
    );
    expect(reportApiReachability).not.toHaveBeenCalled();
  });
});
