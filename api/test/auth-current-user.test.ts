import { afterEach, describe, expect, it, vi } from 'vitest';
import { restoreEnvConfig, withEnvConfig } from './config-helpers';

const { findById } = vi.hoisted(() => ({ findById: vi.fn() }));
vi.mock('../repositories/useRepositories', () => ({ default: async () => ({ users: { findById } }) }));

import authCurrentUser from '../http/helpers/auth-current-user';
import { generateUserJWT } from '../repositories/helpers/user-auth';
import { type UserRecord } from '../repositories/helpers/types';

const DAY_MS = 24 * 60 * 60 * 1000;

const requestFor = (ageDays: number, emailVerificationCode = '123456') => {
  withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true', EMAIL_VERIFICATION_GRACE_DAYS: '7' });
  const user = {
    id: 'u1',
    email: 'user@example.com',
    isAdmin: false,
    hasLocalAccount: true,
    tokenVersion: 0,
    emailVerificationCode,
    createdAt: new Date(Date.now() - ageDays * DAY_MS),
  } as UserRecord;
  findById.mockResolvedValue(user);
  return { headers: { authorization: `Bearer ${generateUserJWT(user)}` } };
};

describe('authCurrentUser email verification deadline', () => {
  afterEach(restoreEnvConfig);

  it('rejects an existing session once the deadline has passed', async () => {
    await expect(authCurrentUser(requestFor(8))).rejects.toMatchObject({
      status: 403,
      details: [{ code: 'verify_email', field: null, properties: { email: 'user@example.com' } }],
    });
  });

  it('accepts an unverified session inside the grace period', async () => {
    await expect(authCurrentUser(requestFor(6))).resolves.toMatchObject({ id: 'u1' });
  });

  it('accepts an old verified account', async () => {
    await expect(authCurrentUser(requestFor(400, ''))).resolves.toMatchObject({ id: 'u1' });
  });

  it('lets an overdue session through on routes that opt out or have optional auth', async () => {
    const req = requestFor(8);
    await expect(authCurrentUser(req, { allowUnverified: true })).resolves.toMatchObject({ id: 'u1' });
    await expect(authCurrentUser(req, { optional: true })).resolves.toMatchObject({ id: 'u1' });
  });
});
