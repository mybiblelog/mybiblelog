import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpClient } from '../platform/http-client.ts';
import {
  completeEmailChange,
  fetchAuthUser,
  getEmailVerificationStatus,
  login,
  register,
  resendVerificationEmail,
  validatePasswordResetCode,
} from './api.ts';

const mockedHttpClient = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() };
const http = mockedHttpClient as unknown as HttpClient;

beforeEach(() => vi.clearAllMocks());

describe('session responses', () => {
  it('returns the token and user', async () => {
    mockedHttpClient.post.mockResolvedValue({ data: { token: 'tok', user: { email: 'a@b.com' } } });
    await expect(login(http, { email: 'a@b.com', password: 'pw' })).resolves.toEqual({
      token: 'tok',
      user: { email: 'a@b.com' },
    });
    expect(mockedHttpClient.post).toHaveBeenCalledWith('/api/auth/login', { email: 'a@b.com', password: 'pw' });
  });

  it('drops an empty token and a missing user', async () => {
    mockedHttpClient.post.mockResolvedValue({ data: { token: '' } });
    await expect(completeEmailChange(http, { email: 'a@b.com', code: '123' })).resolves.toEqual({
      token: undefined,
      user: null,
    });
  });
});

describe('fetchAuthUser', () => {
  it('returns null for the `{ user: null }` invalid-session answer', async () => {
    mockedHttpClient.get.mockResolvedValue({ data: { user: null } });
    await expect(fetchAuthUser(http)).resolves.toBeNull();
  });
});

describe('resendVerificationEmail', () => {
  it('normalizes the cooldown payload', async () => {
    mockedHttpClient.post.mockResolvedValue({ data: { success: false, secondsUntilCanRetry: '30' } });
    await expect(resendVerificationEmail(http, { email: 'a@b.com' })).resolves.toEqual({
      success: false,
      secondsUntilCanRetry: 30,
    });
  });
});

describe('validatePasswordResetCode', () => {
  it('reads data.valid', async () => {
    mockedHttpClient.post.mockResolvedValue({ data: { valid: true } });
    await expect(validatePasswordResetCode(http, { email: 'a@b.com', code: '1' })).resolves.toBe(true);
    mockedHttpClient.post.mockResolvedValue({ data: undefined });
    await expect(validatePasswordResetCode(http, { email: 'a@b.com', code: '1' })).resolves.toBe(false);
  });
});

describe('register', () => {
  it('returns the new session, or no user for a registered address', async () => {
    mockedHttpClient.post.mockResolvedValue({ data: { success: true, user: { email: 'a@b.com' } } });
    await expect(register(http, { email: 'a@b.com', password: 'pw' })).resolves.toEqual({
      token: undefined,
      user: { email: 'a@b.com' },
    });
    mockedHttpClient.post.mockResolvedValue({ data: { success: true } });
    await expect(register(http, { email: 'a@b.com', password: 'pw' })).resolves.toEqual({ token: undefined, user: null });
  });
});

describe('getEmailVerificationStatus', () => {
  const now = new Date('2026-12-14T00:00:00Z');

  it('treats a missing deadline as verified', () => {
    expect(getEmailVerificationStatus(null, now)).toBe('verified');
    expect(getEmailVerificationStatus({ emailVerificationDeadline: null }, now)).toBe('verified');
  });

  it('is pending before the deadline and overdue from it on', () => {
    expect(getEmailVerificationStatus({ emailVerificationDeadline: '2026-12-15T00:00:00Z' }, now)).toBe('pending');
    expect(getEmailVerificationStatus({ emailVerificationDeadline: '2026-12-14T00:00:00Z' }, now)).toBe('overdue');
  });
});
