import { Linking, Platform, Pressable, Text } from "react-native";
import { Bible, BibleApps, BibleVersions } from "@mybiblelog/shared";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { useUserSettingsStore } from "@/src/stores/userSettings";
import { DEFAULT_LOCAL_USER_SETTINGS } from "@/src/settings/userSettingsStorage";
import { useOpenPassageInBible } from "./useOpenPassageInBible";

const openURL = jest.spyOn(Linking, "openURL");

const john3 = Bible.makeVerseId(43, 3, 1);

function OpenButton() {
  const open = useOpenPassageInBible();
  return (
    <Pressable testID="open" onPress={() => open(john3, john3)}>
      <Text>open</Text>
    </Pressable>
  );
}

function seed(preferredBibleApp: string, preferredBibleVersion: string) {
  useUserSettingsStore.setState({
    state: {
      status: "ready",
      settings: { ...DEFAULT_LOCAL_USER_SETTINGS, preferredBibleApp, preferredBibleVersion },
      isRefreshingFromServer: false,
    },
  });
}

async function pressOpen() {
  const screen = await renderWithProviders(<OpenButton />);
  await act(async () => {
    await fireEvent.press(screen.getByTestId("open"));
  });
  return screen;
}

beforeEach(() => {
  openURL.mockReset();
  openURL.mockResolvedValue(undefined);
  Platform.OS = "ios";
});

describe("useOpenPassageInBible", () => {
  it("opens the saved pair without a notice", async () => {
    seed(BibleApps.BIBLEGATEWAY, BibleVersions.NIV);
    const { queryByText } = await pressOpen();

    expect(openURL.mock.calls[0][0]).toContain("version=NIV");
    expect(queryByText(/doesn't offer/)).toBeNull();
  });

  it("says which site opened when the saved app lacks the translation", async () => {
    seed(BibleApps.BLUELETTERBIBLE, BibleVersions.NABRE);
    const { findByText } = await pressOpen();

    expect(openURL.mock.calls[0][0]).toContain("version=NABRE");
    expect(
      await findByText(/Blue Letter Bible doesn't offer New American Bible Revised Edition/)
    ).toBeTruthy();
  });

  it("reports a link that opened nothing", async () => {
    seed(BibleApps.BIBLEGATEWAY, BibleVersions.NIV);
    openURL.mockRejectedValue(new Error("no handler"));
    const { findByText } = await pressOpen();

    expect(await findByText("Unable to open Bible app.")).toBeTruthy();
  });
});
