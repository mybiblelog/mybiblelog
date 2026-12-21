import { describe, it, expect, vi, beforeEach } from 'vitest';
import auth from '~/middleware/auth';

const { authState } = vi.hoisted(() => ({
  authState: { loggedIn: true, user: null as Record<string, unknown> | null },
}));
vi.mock('~/stores/auth', () => ({ useAuthStore: () => authState }));

const runMiddleware = auth as unknown as (to: { meta: Record<string, unknown> }) => unknown;

const DAY_MS = 24 * 60 * 60 * 1000;
const withDeadline = (offsetMs: number) => {
  authState.user = { email: 'a@b.com', emailVerificationDeadline: new Date(Date.now() + offsetMs).toISOString() };
};

let navigateToMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  authState.loggedIn = true;
  navigateToMock = vi.fn((path: string) => path);
  vi.stubGlobal('navigateTo', navigateToMock);
});

describe('auth middleware email verification gate', () => {
  it('sends an overdue user to the verify-account page', () => {
    withDeadline(-DAY_MS);
    expect(runMiddleware({ meta: {} })).toBe('/verify-account');
  });

  it('lets an overdue user reach pages that allow unverified accounts', () => {
    withDeadline(-DAY_MS);
    expect(runMiddleware({ meta: { allowUnverified: true } })).toBeUndefined();
  });

  it('lets a user inside the grace period through', () => {
    withDeadline(DAY_MS);
    expect(runMiddleware({ meta: {} })).toBeUndefined();
  });

  it('lets a verified user through', () => {
    authState.user = { email: 'a@b.com', emailVerificationDeadline: null };
    expect(runMiddleware({ meta: {} })).toBeUndefined();
  });
});
