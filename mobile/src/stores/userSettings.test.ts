const DEFAULTS = {
  lookBackDate: "2020-01-01",
  dailyVerseCountGoal: 86,
  preferredBibleVersion: "ESV",
  preferredBibleApp: "",
};

jest.mock("@/src/settings/userSettingsStorage", () => ({
  DEFAULT_LOCAL_USER_SETTINGS: DEFAULTS,
  deriveDefaultSettings: jest.fn(() => DEFAULTS),
  readLocalUserSettings: jest.fn(),
  saveLocalUserSettings: jest.fn(),
}));
jest.mock("@/src/api/settingsApi", () => ({
  getSettings: jest.fn(),
  updateSettings: jest.fn(),
}));
jest.mock("@/src/stores/auth", () => ({
  getAuthToken: jest.fn(() => "tok"),
  useAuthStore: {
    getState: jest.fn(() => ({ state: { status: "authenticated" } })),
    subscribe: jest.fn(),
  },
}));
jest.mock("@/src/stores/connectivity", () => ({
  getIsOnline: jest.fn(() => true),
  useConnectivityStore: { subscribe: jest.fn() },
}));

import { readLocalUserSettings, saveLocalUserSettings } from "@/src/settings/userSettingsStorage";
import { appStorage } from "@/src/storage/keys";
import {
  __resetForTest as resetStorageHealth,
  recoverStorage,
  reportStorageFailure,
} from "@/src/storage/health";
import { getSettings, updateSettings } from "@/src/api/settingsApi";
import { getIsOnline } from "@/src/stores/connectivity";
import { useAuthStore } from "@/src/stores/auth";
import { initUserSettings, useUserSettingsStore, userSettingsActions } from "./userSettings";

const actions = () => useUserSettingsStore.getState();

function setReady(settings = DEFAULTS) {
  useUserSettingsStore.setState({
    state: { status: "ready", settings, isRefreshingFromServer: false },
  });
}

beforeEach(() => {
  (getIsOnline as jest.Mock).mockReturnValue(true);
  (saveLocalUserSettings as jest.Mock).mockResolvedValue(true);
  setReady();
});

describe("setLocalSettings", () => {
  it("merges and persists the partial update", async () => {
    await actions().setLocalSettings({ preferredBibleApp: "youversion" });
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.preferredBibleApp).toBe("youversion");
    expect(saveLocalUserSettings).toHaveBeenCalledWith(
      expect.objectContaining({ preferredBibleApp: "youversion" })
    );
  });
});

describe("setLocalSettingsWithPendingSync", () => {
  it("merges the setting locally and flags a pending server push", async () => {
    const setSpy = jest.spyOn(appStorage, "set").mockResolvedValue(true);

    await userSettingsActions.setLocalSettingsWithPendingSync({
      preferredBibleApp: "YOUVERSIONAPP",
      dailyVerseCountGoal: 50,
    });

    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.preferredBibleApp).toBe("YOUVERSIONAPP");
    expect(setSpy).toHaveBeenCalledWith("settingsPendingServerPush", [
      "preferredBibleApp",
      "dailyVerseCountGoal",
    ]);

    setSpy.mockRestore();
  });

  it("stages the onboarding canon choice for the next sign-in", async () => {
    const setSpy = jest.spyOn(appStorage, "set").mockResolvedValue(true);

    await userSettingsActions.setLocalSettingsWithPendingSync({ includeDeuterocanonical: true });

    expect(setSpy).toHaveBeenCalledWith("settingsPendingServerPush", ["includeDeuterocanonical"]);
    setSpy.mockRestore();
  });
});

describe("refreshFromServer", () => {
  it("applies server truth and persists when values differ", async () => {
    (getSettings as jest.Mock).mockResolvedValue({ dailyVerseCountGoal: 100 });
    await actions().refreshFromServer();
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.dailyVerseCountGoal).toBe(100);
    expect(saveLocalUserSettings).toHaveBeenCalled();
  });

  it("applies the server's canon choice", async () => {
    (getSettings as jest.Mock).mockResolvedValue({ includeDeuterocanonical: true });
    await actions().refreshFromServer();
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.includeDeuterocanonical).toBe(true);
  });

  it("does not persist when server values match local settings", async () => {
    (getSettings as jest.Mock).mockResolvedValue({ dailyVerseCountGoal: 86 });
    await actions().refreshFromServer();
    expect(saveLocalUserSettings).not.toHaveBeenCalled();
  });

  it("is a no-op when offline", async () => {
    (getIsOnline as jest.Mock).mockReturnValue(false);
    await actions().refreshFromServer();
    expect(getSettings).not.toHaveBeenCalled();
  });

  it("applies the account's reading app", async () => {
    setReady({ ...DEFAULTS, preferredBibleApp: "BIBLEGATEWAY" });
    (getSettings as jest.Mock).mockResolvedValue({ preferredBibleApp: "LOGOS" });
    await actions().refreshFromServer();
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.preferredBibleApp).toBe("LOGOS");
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("uploads this device's reading app when the account has none", async () => {
    setReady({ ...DEFAULTS, preferredBibleApp: "BLUELETTERBIBLE" });
    (getSettings as jest.Mock).mockResolvedValue({ preferredBibleApp: null });
    (updateSettings as jest.Mock).mockResolvedValue({ preferredBibleApp: "BLUELETTERBIBLE" });
    await actions().refreshFromServer();
    expect(updateSettings).toHaveBeenCalledWith({ preferredBibleApp: "BLUELETTERBIBLE" });
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.preferredBibleApp).toBe("BLUELETTERBIBLE");
  });

  it("keeps this device's reading app when the server refuses it", async () => {
    setReady({ ...DEFAULTS, preferredBibleApp: "BLUELETTERBIBLE" });
    (getSettings as jest.Mock).mockResolvedValue({ preferredBibleApp: null });
    (updateSettings as jest.Mock).mockRejectedValue(new Error("400"));
    await actions().refreshFromServer();
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.preferredBibleApp).toBe("BLUELETTERBIBLE");
  });
});

describe("updateServerSettings", () => {
  it("returns true and applies the server response on success", async () => {
    (updateSettings as jest.Mock).mockResolvedValue({ dailyVerseCountGoal: 42 });
    const ok = await actions().updateServerSettings({ dailyVerseCountGoal: 42 });
    expect(ok).toBe(true);
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.dailyVerseCountGoal).toBe(42);
  });

  it("returns false when offline without calling the API", async () => {
    (getIsOnline as jest.Mock).mockReturnValue(false);
    const ok = await actions().updateServerSettings({ dailyVerseCountGoal: 42 });
    expect(ok).toBe(false);
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("returns false when the API call throws", async () => {
    (updateSettings as jest.Mock).mockRejectedValue(new Error("500"));
    const ok = await actions().updateServerSettings({ dailyVerseCountGoal: 42 });
    expect(ok).toBe(false);
  });
});

/**
 * Driven through the real `storage/health` registry rather than by reaching for
 * the rehydrator directly, so the wiring `initUserSettings` sets up is part of
 * what's under test.
 */
describe("rehydrating after a failed read", () => {
  const KEY = appStorage.keyName("userSettings");
  const STORED = {
    lookBackDate: "2019-05-05",
    dailyVerseCountGoal: 120,
    preferredBibleVersion: "NIV",
    preferredBibleApp: "youversion",
  };

  // Captured here, not read from `useAuthStore.subscribe.mock.calls` inside a
  // test: `clearMocks: true` (jest.config.js) wipes recorded calls before each
  // test, but `initUserSettings` — and therefore this `subscribe` call — only
  // ever runs once, in this `beforeAll`.
  let authListener: () => void;

  beforeAll(() => {
    // `initUserSettings` is module-guarded, so this registers the rehydrator
    // once for the whole describe.
    (readLocalUserSettings as jest.Mock).mockResolvedValue({ status: "ok", value: DEFAULTS });
    (getSettings as jest.Mock).mockRejectedValue(new Error("offline"));
    initUserSettings();
    authListener = (useAuthStore.subscribe as jest.Mock).mock.calls[0][0];
  });

  beforeEach(() => {
    jest.useFakeTimers();
    setReady();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  afterAll(() => {
    resetStorageHealth();
  });

  async function recoverWithDisk(disk: unknown) {
    (readLocalUserSettings as jest.Mock).mockResolvedValue(disk);
    reportStorageFailure(KEY, "read");
    await recoverStorage();
    const state = useUserSettingsStore.getState().state;
    return state.status === "ready" ? state.settings : null;
  }

  // The whole point of the field-level merge: the hydration defaults the failed
  // read produced must never be promoted into durable truth.
  it("restores stored values the failed read had replaced with defaults", async () => {
    const settings = await recoverWithDisk({ status: "ok", value: STORED });
    expect(settings).toEqual(STORED);
    expect(saveLocalUserSettings).toHaveBeenCalledWith(STORED);
  });

  it("keeps a field the user chose during the outage", async () => {
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(false); // refused
    await actions().setLocalSettings({ dailyVerseCountGoal: 200 });
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(true);

    const settings = await recoverWithDisk({ status: "ok", value: STORED });
    expect(settings).toEqual({ ...STORED, dailyVerseCountGoal: 200 });
  });

  // A device can sign out and a different account sign in without an app
  // restart. A field left dirty by the first account must not leak into the
  // next account's settings the next time this key rehydrates.
  it("does not carry a dirty field across a sign-out", async () => {
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(false); // refused
    await actions().setLocalSettings({ dailyVerseCountGoal: 200 });
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(true);

    // Simulate the session ending via the listener `initUserSettings`
    // registered with the mocked `useAuthStore.subscribe`.
    (useAuthStore.getState as jest.Mock).mockReturnValue({ state: { status: "unauthenticated" } });
    authListener();

    (useAuthStore.getState as jest.Mock).mockReturnValue({ state: { status: "authenticated" } });
    const settings = await recoverWithDisk({ status: "ok", value: STORED });
    expect(settings).toEqual(STORED);
  });

  // Choosing the value that happens to match the hydration default is still a
  // choice, so it is keyed on intent rather than on a value diff.
  it("keeps a chosen field even when it matches the hydration default", async () => {
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(false);
    await actions().setLocalSettings({ dailyVerseCountGoal: DEFAULTS.dailyVerseCountGoal });
    (saveLocalUserSettings as jest.Mock).mockResolvedValue(true);

    const settings = await recoverWithDisk({ status: "ok", value: STORED });
    expect(settings?.dailyVerseCountGoal).toBe(DEFAULTS.dailyVerseCountGoal);
  });

  // Once a write lands, the field is on disk and no longer overrides it — or a
  // later outage would take everything ever written wholesale.
  it("stops overriding a field once its write succeeds", async () => {
    await actions().setLocalSettings({ dailyVerseCountGoal: 200 });

    const settings = await recoverWithDisk({ status: "ok", value: STORED });
    expect(settings).toEqual(STORED);
  });

  it("leaves memory alone while the backend is still refusing", async () => {
    const settings = await recoverWithDisk({ status: "unreadable" });
    expect(settings).toEqual(DEFAULTS);
    expect(saveLocalUserSettings).not.toHaveBeenCalled();
  });

  // Nothing worth merging, but re-persisting is what gets the key writing again.
  it("re-persists memory when nothing is stored", async () => {
    const settings = await recoverWithDisk({ status: "absent" });
    expect(settings).toEqual(DEFAULTS);
    expect(saveLocalUserSettings).toHaveBeenCalledWith(DEFAULTS);
  });
});
