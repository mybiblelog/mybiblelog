import { useAuthStore } from "@/src/stores/auth";
import { useUserSettingsStore } from "@/src/stores/userSettings";
import {
  fireEvent,
  renderWithProviders,
  screen,
  waitFor,
} from "@/src/test-utils/renderWithProviders";
import { TrackerStartOfferCard } from "./TrackerStartOfferCard";

const updateServerSettings = jest.fn();
const TITLE = "Some of your reading isn’t being counted";

function seed({ offer = "2026-01-05" as string | null, lookBackDate = "2026-03-01" } = {}) {
  useUserSettingsStore.setState({
    trackerStartOffer: offer,
    state: {
      status: "ready",
      settings: {
        lookBackDate,
        dailyVerseCountGoal: 86,
        preferredBibleVersion: "KJV",
        preferredBibleApp: "",
      },
      isRefreshingFromServer: false,
    },
    updateServerSettings,
  });
}

beforeEach(() => {
  updateServerSettings.mockResolvedValue(true);
  useAuthStore.setState({
    state: { status: "authenticated", session: { token: "t", user: { email: "a@example.com" } } },
  });
  seed();
});

describe("TrackerStartOfferCard", () => {
  it("moves the tracker start date to the offered date", async () => {
    await renderWithProviders(<TrackerStartOfferCard />);
    expect(screen.getByText(TITLE)).toBeTruthy();
    await fireEvent.press(screen.getByText("Move Start Date"));
    await waitFor(() =>
      expect(updateServerSettings).toHaveBeenCalledWith({ lookBackDate: "2026-01-05" })
    );
  });

  it("stays up when the date couldn't be saved", async () => {
    updateServerSettings.mockResolvedValue(false);
    await renderWithProviders(<TrackerStartOfferCard />);
    await fireEvent.press(screen.getByText("Move Start Date"));
    await screen.findByText("Something went wrong. Please try again.");
    expect(screen.getByText(TITLE)).toBeTruthy();
  });

  it("goes away without changing the date when the user keeps it", async () => {
    await renderWithProviders(<TrackerStartOfferCard />);
    await fireEvent.press(screen.getByText("Keep Current Date"));
    await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
    expect(updateServerSettings).not.toHaveBeenCalled();
  });

  it.each([
    ["there is no offer", { offer: null }],
    ["the date already covers it", { lookBackDate: "2026-01-01" }],
  ])("stays hidden when %s", async (_name, state) => {
    seed(state);
    await renderWithProviders(<TrackerStartOfferCard />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
