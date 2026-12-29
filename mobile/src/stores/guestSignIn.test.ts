/**
 * Signing in with a guest's reading log on the device.
 *
 * Runs the real auth, log-entry and settings stores together against a fake
 * account, because the bug this covers lived between them: a new account's
 * tracker start date (the day it was created) replaced the guest's and hid all
 * of their progress, while every entry uploaded fine.
 */
import dayjs from "dayjs";
import type { LogEntry } from "@/src/types/log-entry";

type Account = { settings: Record<string, unknown>; entries: LogEntry[] };
let mockAccount: Account;
const mockGetSettings = jest.fn();
const mockUpdateSettings = jest.fn();
const mockFetchLogEntries = jest.fn();
const mockPostLogEntry = jest.fn();

jest.mock("@mybiblelog/shared", () => ({
  ...jest.requireActual("@mybiblelog/shared"),
  fetchLogEntries: mockFetchLogEntries,
  postLogEntry: mockPostLogEntry,
}));
jest.mock("@/src/api/settingsApi", () => ({
  getSettings: mockGetSettings,
  updateSettings: mockUpdateSettings,
}));
jest.mock("@/src/stores/connectivity", () => ({
  getIsOnline: () => true,
  reportApiReachability: () => {},
  resetApiReachability: () => {},
  useConnectivityStore: { subscribe: () => () => {} },
}));

const daysAgo = (n: number) => dayjs().subtract(n, "day").format("YYYY-MM-DD");
const TODAY = daysAgo(0);
const guestEntry = (n: number) => ({
  clientId: `guest-${n}`,
  date: daysAgo(n),
  startVerseId: 143003016,
  endVerseId: 143003018,
});
const accountEntry = { id: "old", date: TODAY, startVerseId: 101001001, endVerseId: 101001002 };

async function flush(): Promise<void> {
  for (let i = 0; i < 60; i++) await new Promise((resolve) => setImmediate(resolve));
}

type Device = {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  sync: () => Promise<void>;
  settings: typeof import("./userSettings");
  lookBackDate: () => string | null;
  offer: () => string | null;
  storedOffer: () => Promise<string | null>;
  /** Entries that count toward progress. */
  countedEntries: () => number;
};

/** Launch the app with this storage, as a guest unless a session is stored. */
async function onDevice(
  storage: Record<string, unknown>,
  fn: (device: Device) => Promise<void>
): Promise<void> {
  await jest.isolateModulesAsync(async () => {
    const asyncStorageModule = require("@react-native-async-storage/async-storage");
    const AsyncStorage = asyncStorageModule.default ?? asyncStorageModule;
    await AsyncStorage.clear();
    for (const [key, value] of Object.entries(storage)) {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    }
    const auth = require("./auth") as typeof import("./auth");
    const log = require("./logEntries") as typeof import("./logEntries");
    const settings = require("./userSettings") as typeof import("./userSettings");

    const lookBackDate = () => {
      const { state } = settings.useUserSettingsStore.getState();
      return state.status === "ready" ? state.settings.lookBackDate : null;
    };
    auth.useAuthStore.setState({ state: { status: "unauthenticated" } });
    log.initLogEntries();
    settings.initUserSettings();
    await flush();

    await fn({
      settings,
      lookBackDate,
      offer: () => settings.useUserSettingsStore.getState().trackerStartOffer,
      storedOffer: () => AsyncStorage.getItem("userSettings.trackerStartOffer.v1"),
      countedEntries: () => {
        const { state } = log.useLogEntriesStore.getState();
        const from = lookBackDate() ?? "";
        return state.status === "ready" ? state.entries.filter((e) => e.date >= from).length : -1;
      },
      signIn: async () => {
        await auth.useAuthStore.getState().establishSession("token", "reader@example.com");
        await flush();
      },
      signOut: async () => {
        auth.useAuthStore.setState({ state: { status: "unauthenticated" } });
        await flush();
      },
      sync: async () => {
        await log.logEntryActions.syncNow();
        await flush();
      },
    });
  });
}

const guestLog = { "logEntries.v1": [guestEntry(30), guestEntry(20), guestEntry(10)] };

beforeEach(() => {
  mockAccount = { settings: { dailyVerseCountGoal: 86, lookBackDate: TODAY }, entries: [] };
  mockGetSettings.mockImplementation(async () => ({ ...mockAccount.settings }));
  mockUpdateSettings.mockImplementation(async (partial: object) => {
    Object.assign(mockAccount.settings, partial);
    return { ...mockAccount.settings };
  });
  mockFetchLogEntries.mockImplementation(async () => [...mockAccount.entries]);
  mockPostLogEntry.mockImplementation(async (_http: unknown, entry: LogEntry) => {
    const created = { ...entry, id: `server-${mockAccount.entries.length}` };
    mockAccount.entries.push(created);
    return created;
  });
});

describe("a guest creating a new account", () => {
  it("keeps their tracker start date, so all of their reading still counts", async () => {
    await onDevice(guestLog, async (device) => {
      expect(device.countedEntries()).toBe(3);

      await device.signIn();

      expect(mockAccount.entries).toHaveLength(3);
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(30));
      expect(device.lookBackDate()).toBe(daysAgo(30));
      expect(device.countedEntries()).toBe(3);
      expect(device.offer()).toBeNull();
    });
  });

  it("keeps it alongside choices staged by the onboarding wizard", async () => {
    const storage = {
      ...guestLog,
      "userSettings.v1": {
        lookBackDate: daysAgo(30),
        dailyVerseCountGoal: 40,
        preferredBibleVersion: "NIV",
        preferredBibleApp: "",
      },
      "userSettings.pendingServerPush.v2": ["dailyVerseCountGoal"],
    };
    await onDevice(storage, async (device) => {
      await device.signIn();
      expect(mockAccount.settings).toMatchObject({
        dailyVerseCountGoal: 40,
        lookBackDate: daysAgo(30),
      });
      expect(device.countedEntries()).toBe(3);
    });
  });

  it("keeps settings the guest changed after onboarding", async () => {
    await onDevice(guestLog, async (device) => {
      await device.settings.userSettingsActions.setLocalSettingsWithPendingSync({
        preferredBibleVersion: "ESV",
      });
      mockAccount.settings.preferredBibleVersion = "NASB2020";

      await device.signIn();

      expect(mockAccount.settings.preferredBibleVersion).toBe("ESV");
      const { state } = device.settings.useUserSettingsStore.getState();
      expect(state.status === "ready" && state.settings.preferredBibleVersion).toBe("ESV");
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(30));
    });
  });

  it("keeps a start date the guest had moved past their older entries", async () => {
    const storage = {
      ...guestLog,
      "userSettings.v1": {
        lookBackDate: daysAgo(15),
        dailyVerseCountGoal: 86,
        preferredBibleVersion: "NIV",
        preferredBibleApp: "",
      },
    };
    await onDevice(storage, async (device) => {
      await device.signIn();
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(15));
    });
  });

  it.each([
    ["the settings can't be fetched", mockGetSettings],
    ["the account's entries can't be checked", mockFetchLogEntries],
    ["the date can't be saved", mockUpdateSettings],
  ])("uploads nothing while %s, then recovers", async (_name, request) => {
    await onDevice(guestLog, async (device) => {
      const healthy = request.getMockImplementation()!;
      request.mockRejectedValue(new Error("network"));
      await device.signIn();
      expect(mockPostLogEntry).not.toHaveBeenCalled();
      expect(device.countedEntries()).toBe(3);

      request.mockImplementation(healthy);
      await device.sync();
      expect(mockAccount.entries).toHaveLength(3);
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(30));
      expect(device.countedEntries()).toBe(3);
    });
  });

  it("isn't undone by changing another setting before the date is settled", async () => {
    await onDevice(guestLog, async (device) => {
      mockGetSettings.mockRejectedValueOnce(new Error("network"));
      await device.signIn();
      await device.settings.userSettingsActions.updateServerSettings({ dailyVerseCountGoal: 50 });
      expect(device.lookBackDate()).toBe(daysAgo(30));

      await device.sync();
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(30));
    });
  });
});

describe("a guest signing in to an account that already has entries", () => {
  beforeEach(() => {
    mockAccount.entries = [accountEntry];
    mockAccount.settings.lookBackDate = daysAgo(15);
  });

  it("keeps the account's date and offers the earlier one", async () => {
    await onDevice(guestLog, async (device) => {
      await device.signIn();
      expect(mockAccount.entries).toHaveLength(4);
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(15));
      expect(device.lookBackDate()).toBe(daysAgo(15));
      expect(device.offer()).toBe(daysAgo(30));
      expect(await device.storedOffer()).toBe(JSON.stringify(daysAgo(30)));
    });
  });

  it("moves the date and clears the offer when accepted", async () => {
    await onDevice(guestLog, async (device) => {
      await device.signIn();
      await device.settings.userSettingsActions.updateServerSettings({
        lookBackDate: device.offer()!,
      });
      expect(mockAccount.settings.lookBackDate).toBe(daysAgo(30));
      expect(device.countedEntries()).toBe(4);
      expect(device.offer()).toBeNull();
      expect(await device.storedOffer()).toBeNull();
    });
  });

  it("offers nothing when none of the guest's entries would be hidden", async () => {
    await onDevice({ "logEntries.v1": [guestEntry(5)] }, async (device) => {
      await device.signIn();
      expect(device.offer()).toBeNull();
      expect(device.lookBackDate()).toBe(daysAgo(15));
    });
  });

  it("drops the offer when the session ends", async () => {
    await onDevice(guestLog, async (device) => {
      await device.signIn();
      await device.signOut();
      expect(device.offer()).toBeNull();
      expect(await device.storedOffer()).toBeNull();
    });
  });

  it("restores an unanswered offer on the next launch", async () => {
    const storage = { "userSettings.trackerStartOffer.v1": daysAgo(30) };
    await onDevice(storage, async (device) => {
      expect(device.offer()).toBe(daysAgo(30));
    });
  });
});

it("leaves the account's date alone when only another account's synced entries are on the device", async () => {
  const storage = { "logEntries.v1": [{ ...guestEntry(30), id: "other-account" }] };
  await onDevice(storage, async (device) => {
    await device.signIn();
    expect(mockAccount.settings.lookBackDate).toBe(TODAY);
    expect(device.offer()).toBeNull();
  });
});
