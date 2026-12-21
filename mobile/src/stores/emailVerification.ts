import { create } from "zustand";
import {
  fetchAuthUser,
  getEmailVerificationStatus,
  type EmailVerificationStatus,
} from "@mybiblelog/shared";
import { httpClient } from "@/src/api/httpClient";
import { getAuthToken, useAuthStore } from "@/src/stores/auth";

/**
 * The signed-in account's email verification deadline, from `GET /auth/user`.
 * Unknown (`undefined`) until that answers, and treated as verified meanwhile so
 * an offline launch never shows a gate it can't confirm.
 */
type EmailVerificationState = {
  deadline: string | null | undefined;
};

export const useEmailVerificationStore = create<EmailVerificationState>(() => ({
  deadline: undefined,
}));

export async function refreshEmailVerification(): Promise<void> {
  const token = getAuthToken();
  if (!token) {
    useEmailVerificationStore.setState({ deadline: undefined });
    return;
  }
  try {
    const user = await fetchAuthUser(httpClient);
    // The session may have changed while the request was in flight.
    if (getAuthToken() !== token) return;
    useEmailVerificationStore.setState({ deadline: user?.emailVerificationDeadline ?? null });
  } catch {
    // Keep the last known answer; the next session change retries.
  }
}

let started = false;

export function initEmailVerification(): void {
  if (started) return;
  started = true;
  let lastToken = getAuthToken();
  void refreshEmailVerification();
  useAuthStore.subscribe(() => {
    const token = getAuthToken();
    if (token === lastToken) return;
    lastToken = token;
    void refreshEmailVerification();
  });
}

export function useEmailVerificationStatus(): EmailVerificationStatus {
  const deadline = useEmailVerificationStore((s) => s.deadline);
  return getEmailVerificationStatus({ emailVerificationDeadline: deadline ?? null });
}

export function useEmailVerificationDeadline(): string | null {
  return useEmailVerificationStore((s) => s.deadline) ?? null;
}

export function useSessionEmail(): string | null {
  return useAuthStore((s) =>
    s.state.status === "authenticated" ? (s.state.session?.user.email ?? null) : null
  );
}
