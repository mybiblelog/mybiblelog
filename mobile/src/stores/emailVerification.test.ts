jest.mock("@/src/api/httpClient", () => ({
  ...jest.requireActual("@/src/api/httpClient"),
  httpClient: { get: jest.fn() },
}));

import { httpClient } from "@/src/api/httpClient";
import { useAuthStore } from "@/src/stores/auth";
import {
  initEmailVerification,
  reportEmailVerificationRequired,
  useEmailVerificationStatus,
  useEmailVerificationStore,
} from "@/src/stores/emailVerification";
import { act, renderHook } from "@testing-library/react-native";

const FUTURE = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const signIn = (token: string) =>
  useAuthStore.setState({
    state: { status: "authenticated", session: { token, user: { email: "a@b.com" } } },
  } as never);

beforeEach(() => {
  signIn("tok");
  (httpClient.get as jest.Mock).mockRejectedValue(new Error("offline"));
  useEmailVerificationStore.setState({ deadline: FUTURE, refusedByApi: false });
});

it("is overdue once the API refuses the session, whatever the device clock says", async () => {
  const { result } = await renderHook(() => useEmailVerificationStatus());
  expect(result.current).toBe("pending");
  await act(async () => reportEmailVerificationRequired("tok"));
  expect(result.current).toBe("overdue");
});

it("ignores a late refusal for a previous session", () => {
  reportEmailVerificationRequired("old-token");
  expect(useEmailVerificationStore.getState().refusedByApi).toBe(false);
});

it("forgets the refusal when the session changes, even if the refresh fails", () => {
  initEmailVerification();
  reportEmailVerificationRequired("tok");
  signIn("verified-token");
  expect(useEmailVerificationStore.getState()).toEqual({
    deadline: undefined,
    refusedByApi: false,
  });
});
