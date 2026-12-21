jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

jest.mock("@/src/api/authApi", () => ({
  ...jest.requireActual("@/src/api/authApi"),
  registerAccount: jest.fn(),
}));

import { router } from "expo-router";
import { registerAccount } from "@/src/api/authApi";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { useAuthStore } from "@/src/stores/auth";
import { useConnectivityStore } from "@/src/stores/connectivity";
import Register from "@/app/register";

beforeEach(() => {
  useAuthStore.setState({ state: { status: "unauthenticated" } });
  useConnectivityStore.setState({ isOnline: true, apiReachable: true });
});

describe("Register screen", () => {
  it("leaves the submit buttons enabled and shows no notice when the server is reachable", async () => {
    const { getByTestId, queryByText } = await renderWithProviders(<Register />);

    expect(getByTestId("register.submit")).not.toBeDisabled();
    expect(getByTestId("register.google")).not.toBeDisabled();
    expect(queryByText("Signing up requires an internet connection.")).toBeNull();
    expect(queryByText("Signing up requires reaching the My Bible Log server.")).toBeNull();
  });

  it("disables submitting and says why while the device is offline", async () => {
    useConnectivityStore.setState({ isOnline: false, apiReachable: null });

    const { getByTestId, getByText } = await renderWithProviders(<Register />);

    expect(getByTestId("register.submit")).toBeDisabled();
    expect(getByTestId("register.google")).toBeDisabled();
    expect(getByText("Signing up requires an internet connection.")).toBeTruthy();
  });

  it("distinguishes an unreachable server from a dead network", async () => {
    useConnectivityStore.setState({ isOnline: true, apiReachable: false });

    const { getByTestId, getByText } = await renderWithProviders(<Register />);

    expect(getByTestId("register.submit")).toBeDisabled();
    expect(getByTestId("register.google")).toBeDisabled();
    expect(getByText("Signing up requires reaching the My Bible Log server.")).toBeTruthy();
  });

  it("signs the new account in and goes home", async () => {
    (registerAccount as jest.Mock).mockResolvedValue({
      ok: true,
      session: { token: "tok", email: "new@example.com" },
    });
    const establishSession = jest.fn(async () => {});
    useAuthStore.setState({ establishSession });

    const { getByTestId } = await renderWithProviders(<Register />);
    await fireEvent.changeText(getByTestId("register.email"), "new@example.com");
    await fireEvent.changeText(getByTestId("register.password"), "password123");
    await act(async () => {
      await fireEvent.press(getByTestId("register.submit"));
    });

    expect(establishSession).toHaveBeenCalledWith("tok", "new@example.com");
    expect(router.replace).toHaveBeenCalledWith("/");
  });
});
