jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
import { fireEvent } from "@testing-library/react-native";
import { renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { useAuthStore } from "@/src/stores/auth";
import { useConnectivityStore } from "@/src/stores/connectivity";
import AccountSettings from "@/app/(tabs)/settings/account";

const logout = jest.fn(async () => {});

beforeEach(() => {
  logout.mockClear();
  useAuthStore.setState({ logout });
  useConnectivityStore.setState({ isOnline: true, apiReachable: true });
});

describe("Account settings screen", () => {
  it("clarifies the signed-out state and offers both Login and Create account", async () => {
    useAuthStore.setState({ state: { status: "unauthenticated" } });
    const { getByText, getByTestId, queryAllByText } = await renderWithProviders(
      <AccountSettings />
    );

    expect(getByText("Not Logged In")).toBeTruthy();
    expect(
      getByText(
        "Your offline data on this device will not sync to your account until you are online and logged in."
      )
    ).toBeTruthy();
    // Both paths are offered so it's clear you don't need an account already.
    expect(getByTestId("settings.login")).toBeTruthy();
    expect(getByTestId("settings.register")).toBeTruthy();
    // Only the button says "Login" now — no redundant inline copy beside it.
    expect(queryAllByText("Login")).toHaveLength(1);
  });

  // A session that ended without a logout must not read as "you have no account".
  it("says the session expired, names the account, and offers only sign-in", async () => {
    useAuthStore.setState({ state: { status: "unauthenticated", lastLoggedInEmail: "a@b.com" } });
    const { getByText, getByTestId, queryByTestId } = await renderWithProviders(
      <AccountSettings />
    );

    expect(getByText("Session expired")).toBeTruthy();
    expect(
      getByText("You were signed in as a@b.com. Sign in again to keep syncing your reading log.")
    ).toBeTruthy();
    expect(getByTestId("settings.sign-in-again")).toBeTruthy();
    expect(queryByTestId("settings.register")).toBeNull();
  });

  it("shows the signed-in email once authenticated", async () => {
    useAuthStore.setState({
      state: { status: "authenticated", session: { token: "t", user: { email: "a@b.com" } } },
    });
    const { getByText } = await renderWithProviders(<AccountSettings />);

    expect(getByText("Logged In")).toBeTruthy();
    expect(getByText("Signed in as a@b.com")).toBeTruthy();
  });

  it("hides the Login button and explains why when offline and signed out", async () => {
    useConnectivityStore.setState({ isOnline: false });
    useAuthStore.setState({ state: { status: "unauthenticated" } });
    const { getByText, queryByTestId } = await renderWithProviders(<AccountSettings />);

    expect(queryByTestId("settings.login")).toBeNull();
    expect(queryByTestId("settings.register")).toBeNull();
    expect(getByText("Offline")).toBeTruthy();
    expect(getByText("Logging in requires an internet connection.")).toBeTruthy();
  });

  // A server outage must not read as "you're offline" — the user's own network
  // is fine and other apps work.
  it("blames the server, not the network, when the API is unreachable", async () => {
    useConnectivityStore.setState({ isOnline: true, apiReachable: false });
    useAuthStore.setState({ state: { status: "unauthenticated" } });
    const { getByText, queryByTestId } = await renderWithProviders(<AccountSettings />);

    expect(queryByTestId("settings.login")).toBeNull();
    expect(getByText("Server unavailable")).toBeTruthy();
    expect(getByText("Logging in requires reaching the My Bible Log server.")).toBeTruthy();
  });

  it("still allows logout while offline", async () => {
    useConnectivityStore.setState({ isOnline: false });
    useAuthStore.setState({
      state: { status: "authenticated", session: { token: "t", user: { email: "a@b.com" } } },
    });
    const { getByText } = await renderWithProviders(<AccountSettings />);

    expect(getByText("Logout")).toBeTruthy();
  });

  it("confirms before logging out", async () => {
    useAuthStore.setState({
      state: { status: "authenticated", session: { token: "t", user: { email: "a@b.com" } } },
    });
    const { getByText, getAllByText, getByTestId } = await renderWithProviders(<AccountSettings />);

    await fireEvent.press(getByTestId("settings.logout"));
    expect(logout).not.toHaveBeenCalled();
    expect(getByText("Log out?")).toBeTruthy();

    await fireEvent.press(getAllByText("Logout")[getAllByText("Logout").length - 1]);
    expect(logout).toHaveBeenCalled();
  });
});
