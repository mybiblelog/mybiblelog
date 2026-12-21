jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

jest.mock("@/src/api/authApi", () => ({
  ...jest.requireActual("@/src/api/authApi"),
  resendVerification: jest.fn(async () => ({ ok: true })),
}));

import { useState } from "react";
import { Text, TextInput } from "react-native";
import { resendVerification } from "@/src/api/authApi";
import { router } from "expo-router";
import { act, fireEvent, renderWithProviders } from "@/src/test-utils/renderWithProviders";
import { useAuthStore } from "@/src/stores/auth";
import {
  reportEmailVerificationRequired,
  useEmailVerificationStore,
} from "@/src/stores/emailVerification";
import { EmailVerificationAlert } from "./EmailVerificationAlert";
import { EmailVerificationGate } from "./EmailVerificationGate";

function Draft() {
  const [value, setValue] = useState("");
  return <TextInput testID="draft" value={value} onChangeText={setValue} />;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

beforeEach(() => {
  jest.clearAllMocks();
  useEmailVerificationStore.setState({ deadline: undefined, refusedByApi: false });
  useAuthStore.setState({
    state: { status: "authenticated", session: { token: "tok", user: { email: "a@b.com" } } },
  } as never);
});

describe("EmailVerificationAlert", () => {
  it("sends a fresh code and opens the verify screen", async () => {
    useEmailVerificationStore.setState({ deadline: inDays(3) });
    const { getByTestId } = await renderWithProviders(<EmailVerificationAlert />);

    await fireEvent.press(getByTestId("today.email-verification.cta"));
    expect(resendVerification).toHaveBeenCalledWith("a@b.com", "en");
    expect(router.push).toHaveBeenCalledWith("/verify-email");
  });

  it("stays hidden for a verified account or before the API has answered", async () => {
    for (const deadline of [null, undefined]) {
      useEmailVerificationStore.setState({ deadline });
      const { queryByTestId } = await renderWithProviders(<EmailVerificationAlert />);
      expect(queryByTestId("today.email-verification")).toBeNull();
    }
  });
});

describe("EmailVerificationGate", () => {
  const app = <Text>app</Text>;

  it("renders the app inside the grace period", async () => {
    useEmailVerificationStore.setState({ deadline: inDays(3) });
    const { getByText, queryByTestId } = await renderWithProviders(
      <EmailVerificationGate>{app}</EmailVerificationGate>
    );
    expect(getByText("app")).toBeTruthy();
    expect(queryByTestId("screen.email-verification-gate")).toBeNull();
  });

  it("covers the app once the deadline has passed", async () => {
    useEmailVerificationStore.setState({ deadline: inDays(-1) });
    const { getByTestId, queryByText } = await renderWithProviders(
      <EmailVerificationGate>{app}</EmailVerificationGate>
    );
    expect(getByTestId("screen.email-verification-gate")).toBeTruthy();
    expect(queryByText("app")).toBeNull();
  });

  it("covers an open app when the API refuses a request, keeping what was typed", async () => {
    useEmailVerificationStore.setState({ deadline: inDays(3) });
    const { getByTestId, queryByTestId } = await renderWithProviders(
      <EmailVerificationGate>
        <Draft />
      </EmailVerificationGate>
    );
    await fireEvent.changeText(getByTestId("draft"), "unsaved thoughts");

    await act(async () => reportEmailVerificationRequired("tok"));
    expect(getByTestId("screen.email-verification-gate")).toBeTruthy();
    expect(getByTestId("draft", { includeHiddenElements: true }).props.value).toBe(
      "unsaved thoughts"
    );

    await act(async () =>
      useEmailVerificationStore.setState({ deadline: null, refusedByApi: false })
    );
    expect(queryByTestId("screen.email-verification-gate")).toBeNull();
    expect(getByTestId("draft").props.value).toBe("unsaved thoughts");
  });
});
