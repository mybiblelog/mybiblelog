jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const mockSaveLocalUserSettings = jest.fn(async () => {});
jest.mock("@/src/settings/userSettingsStorage", () => ({
  ...jest.requireActual("@/src/settings/userSettingsStorage"),
  saveLocalUserSettings: (...args: unknown[]) => mockSaveLocalUserSettings(...(args as [])),
}));

const mockUpdateSettings = jest.fn();
jest.mock("@/src/api/settingsApi", () => ({
  ...jest.requireActual("@/src/api/settingsApi"),
  updateSettings: (...args: unknown[]) => mockUpdateSettings(...(args as [])),
}));

import ReadingSettings from "@/app/(tabs)/settings/reading";
import { appStorage } from "@/src/storage/keys";
import { useAuthStore } from "@/src/stores/auth";
import { useConnectivityStore } from "@/src/stores/connectivity";
import { useUserSettingsStore } from "@/src/stores/userSettings";
import { act, fireEvent, renderWithProviders, waitFor } from "@/src/test-utils/renderWithProviders";

const SAVED = {
  lookBackDate: "2026-01-01",
  dailyVerseCountGoal: 86,
  preferredBibleVersion: "KJV",
  preferredBibleApp: "BIBLEGATEWAY",
};

function seed({
  authenticated = true,
  settings = {},
}: { authenticated?: boolean; settings?: Partial<typeof SAVED> } = {}) {
  useConnectivityStore.setState({ isOnline: true });
  useAuthStore.setState({
    state: authenticated
      ? { status: "authenticated", session: { token: "t", user: { email: "a@b.com" } } }
      : { status: "unauthenticated" },
  });
  useUserSettingsStore.setState({
    state: { status: "ready", settings: { ...SAVED, ...settings }, isRefreshingFromServer: false },
  });
}

beforeEach(() => {
  mockSaveLocalUserSettings.mockClear();
  mockUpdateSettings.mockReset();
  mockUpdateSettings.mockResolvedValue({ ...SAVED });
  seed();
});

describe("Reading settings screen", () => {
  it("does not persist anything while a field is being edited", async () => {
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");

    expect(mockUpdateSettings).not.toHaveBeenCalled();
    expect(mockSaveLocalUserSettings).not.toHaveBeenCalled();
    // The store still holds the saved value, so the rest of the app is unaffected.
    const state = useUserSettingsStore.getState().state;
    expect(state.status === "ready" && state.settings.dailyVerseCountGoal).toBe(86);
  });

  it("saves the daily goal only when Save is pressed", async () => {
    mockUpdateSettings.mockResolvedValue({ ...SAVED, dailyVerseCountGoal: 120 });
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.daily-goal-save"));
    });

    expect(mockUpdateSettings).toHaveBeenCalledWith({ dailyVerseCountGoal: 120 });
    await waitFor(() => {
      const state = useUserSettingsStore.getState().state;
      expect(state.status === "ready" && state.settings.dailyVerseCountGoal).toBe(120);
    });
  });

  it("keeps Save disabled until the value differs from the saved one", async () => {
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);
    const save = getByTestId("settings-reading.daily-goal-save");

    expect(save.props.accessibilityState.disabled).toBe(true);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");
    expect(save.props.accessibilityState.disabled).toBe(false);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "86");
    expect(save.props.accessibilityState.disabled).toBe(true);
  });

  it("discards an edit back to the saved value", async () => {
    const { getByTestId, queryByTestId } = await renderWithProviders(<ReadingSettings />);

    expect(queryByTestId("settings-reading.daily-goal-discard")).toBeNull();

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");
    await fireEvent.press(getByTestId("settings-reading.daily-goal-discard"));

    expect(getByTestId("settings-reading.daily-goal-input").props.value).toBe("86");
    expect(mockUpdateSettings).not.toHaveBeenCalled();
  });

  it("rejects an out-of-range daily goal without saving", async () => {
    const { getByTestId, getByText } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "5000");
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.daily-goal-save"));
    });

    expect(getByText("Enter a whole number between 1 and 1111.")).toBeTruthy();
    expect(mockUpdateSettings).not.toHaveBeenCalled();
  });

  it("rejects a look back date that isn't a real day", async () => {
    const { getByTestId, getByText } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.look-back-date-input"), "2026-02-30");
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.look-back-date-save"));
    });

    expect(getByText("Enter a date as YYYY-MM-DD.")).toBeTruthy();
    expect(mockUpdateSettings).not.toHaveBeenCalled();
  });

  it("stages a picked translation and only saves it, with the app, on Save", async () => {
    mockUpdateSettings.mockResolvedValue({ ...SAVED, preferredBibleVersion: "ESV" });
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.press(getByTestId("settings-reading.version-select"));
    await fireEvent.press(getByTestId("settings-reading.version-option-ESV"));

    // Picking an option stages the choice; Save turns on but nothing is stored.
    expect(mockUpdateSettings).not.toHaveBeenCalled();
    expect(mockSaveLocalUserSettings).not.toHaveBeenCalled();
    expect(
      getByTestId("settings-reading.reading-links-save").props.accessibilityState.disabled
    ).toBe(false);

    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.reading-links-save"));
    });
    expect(mockUpdateSettings).toHaveBeenCalledWith({
      preferredBibleApp: "BIBLEGATEWAY",
      preferredBibleVersion: "ESV",
    });
  });

  it("saves the reading app to the server", async () => {
    mockUpdateSettings.mockResolvedValue({ ...SAVED, preferredBibleApp: "LOGOS" });
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.press(getByTestId("settings-reading.app-select"));
    await fireEvent.press(getByTestId("settings-reading.app-option-LOGOS"));
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.reading-links-save"));
    });

    expect(mockUpdateSettings).toHaveBeenCalledWith({
      preferredBibleApp: "LOGOS",
      preferredBibleVersion: "KJV",
    });
  });

  it("lists only the translations the picked app offers, and won't save a pair it lacks", async () => {
    seed({ settings: { preferredBibleVersion: "NABRE" } });
    const { getByTestId, queryByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.press(getByTestId("settings-reading.app-select"));
    await fireEvent.press(getByTestId("settings-reading.app-option-BLUELETTERBIBLE"));

    expect(getByTestId("settings-reading.version-not-offered")).toBeTruthy();
    await fireEvent.press(getByTestId("settings-reading.version-select"));
    expect(queryByTestId("settings-reading.version-option-NABRE")).toBeNull();
    expect(getByTestId("settings-reading.version-option-KJV")).toBeTruthy();

    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.reading-links-save"));
    });
    expect(mockUpdateSettings).not.toHaveBeenCalled();
    expect(mockSaveLocalUserSettings).not.toHaveBeenCalled();
  });

  it("saves the canon choice to the server", async () => {
    mockUpdateSettings.mockResolvedValue({ ...SAVED, includeDeuterocanonical: true });
    const { getByTestId, getByText } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.press(getByTestId("settings-reading.canon-select"));
    await fireEvent.press(getByText("Include deuterocanonical books"));
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.canon-save"));
    });

    expect(mockUpdateSettings).toHaveBeenCalledWith({ includeDeuterocanonical: true });
    await waitFor(() => {
      const state = useUserSettingsStore.getState().state;
      expect(state.status === "ready" && state.settings.includeDeuterocanonical).toBe(true);
    });
  });

  it("falls back to device storage when signed out", async () => {
    seed({ authenticated: false });
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");
    await act(async () => {
      await fireEvent.press(getByTestId("settings-reading.daily-goal-save"));
    });

    expect(mockUpdateSettings).not.toHaveBeenCalled();
    expect(mockSaveLocalUserSettings).toHaveBeenCalledWith(
      expect.objectContaining({ dailyVerseCountGoal: 120 })
    );
  });

  it.each([
    ["stages a signed-out edit for the next sign-in", false, "daily-goal", "120", true],
    ["never stages the tracker start date", false, "look-back-date", "2026-02-01", false],
    [
      "does not stage a signed-in edit that fails to reach the server",
      true,
      "daily-goal",
      "120",
      false,
    ],
  ])("%s", async (_name, authenticated, field, value, staged) => {
    seed({ authenticated });
    mockUpdateSettings.mockRejectedValue(new Error("network"));
    await appStorage.remove("settingsPendingServerPush");
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId(`settings-reading.${field}-input`), value);
    await act(async () => {
      await fireEvent.press(getByTestId(`settings-reading.${field}-save`));
    });

    const pending = (await appStorage.get("settingsPendingServerPush")) ?? [];
    expect(pending).toEqual(staged ? ["dailyVerseCountGoal"] : []);
    expect(mockSaveLocalUserSettings).toHaveBeenCalled();
  });

  it("keeps an in-progress edit when settings refresh underneath it", async () => {
    const { getByTestId } = await renderWithProviders(<ReadingSettings />);

    await fireEvent.changeText(getByTestId("settings-reading.daily-goal-input"), "120");
    await act(() => {
      useUserSettingsStore.setState({
        state: {
          status: "ready",
          settings: { ...SAVED, dailyVerseCountGoal: 99 },
          isRefreshingFromServer: false,
        },
      });
    });

    expect(getByTestId("settings-reading.daily-goal-input").props.value).toBe("120");
  });
});
