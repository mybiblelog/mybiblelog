import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';

const { findUnverifiedCreatedBefore, deleteAccount } = vi.hoisted(() => ({
  findUnverifiedCreatedBefore: vi.fn(),
  deleteAccount: vi.fn(),
}));

vi.mock('../repositories/useRepositories', () => ({
  default: async () => ({ users: { findUnverifiedCreatedBefore } }),
}));
vi.mock('../http/helpers/delete-account', () => ({ default: deleteAccount }));

import { deleteExpiredUnverifiedAccounts } from '../services/unverified-account-cleanup.service';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('deleteExpiredUnverifiedAccounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findUnverifiedCreatedBefore.mockResolvedValue([{ email: 'a@example.com' }, { email: 'b@example.com' }]);
    deleteAccount.mockResolvedValue(true);
  });
  afterEach(restoreEnvConfig);

  it('deletes accounts left unverified past the TTL', async () => {
    withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true', UNVERIFIED_ACCOUNT_TTL_DAYS: '30' });
    const now = new Date('2026-12-14T00:00:00Z');

    const deleted = await deleteExpiredUnverifiedAccounts(now);

    expect(findUnverifiedCreatedBefore).toHaveBeenCalledWith(new Date(now.getTime() - 30 * DAY_MS));
    expect(deleteAccount).toHaveBeenCalledWith('a@example.com');
    expect(deleteAccount).toHaveBeenCalledWith('b@example.com');
    expect(deleted).toBe(2);
  });

  it('does nothing when the TTL is 0', async () => {
    withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true', UNVERIFIED_ACCOUNT_TTL_DAYS: '0' });
    expect(await deleteExpiredUnverifiedAccounts()).toBe(0);
    expect(findUnverifiedCreatedBefore).not.toHaveBeenCalled();
  });

  it('does nothing when email verification is not required', async () => {
    withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'false' });
    expect(await deleteExpiredUnverifiedAccounts()).toBe(0);
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
