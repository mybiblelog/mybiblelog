import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';

// The google-verify handler imports the OAuth helper directly; mock it so the
// CSRF-state branch is testable without real Google config. `verifyState` is a
// spy (defaulting to false) so individual tests can let the state check pass.
const { mockVerifyState, mockGetGoogleLoginUrl, mockGetUserProfileFromToken } = vi.hoisted(() => ({
  mockVerifyState: vi.fn(() => false),
  mockGetGoogleLoginUrl: vi.fn(() => ({ url: 'https://example.com', state: 'state' })),
  mockGetUserProfileFromToken: vi.fn(async () => ({ id: 'g', email: 'g@example.com', verified_email: true })),
}));
vi.mock('../http/helpers/google-oauth2', () => ({
  default: {
    getGoogleLoginUrl: mockGetGoogleLoginUrl,
    verifyState: mockVerifyState,
    getAccessTokenFromCode: async () => 'token',
    getUserProfileFromToken: mockGetUserProfileFromToken,
  },
}));

// The id-token login handler verifies the token via this helper (which talks to
// Google's tokeninfo endpoint); mock it so the handler is testable without a
// real token or network access.
vi.mock('../http/helpers/google-id-token', () => ({
  default: { verifyGoogleIdToken: vi.fn() },
}));

import {
  getUser,
  login,
  logout,
  logoutAllSessions,
  register,
  verifyEmail,
  changePassword,
  setPassword,
  beginPasswordReset,
  validatePasswordResetCode,
  completePasswordReset,
  beginEmailChange,
  getEmailChange,
  cancelEmailChange,
  completeEmailChange,
  resendEmailVerification,
  getGoogleOauthUrl,
  verifyGoogleOauth,
  googleIdTokenLogin,
} from '../http/handlers/auth';
import { type HttpRequest, type RouteDependencies } from '../http/types';
import { type UserRecord } from '../repositories/helpers/types';
import { AUTH_COOKIE_NAME } from '../http/helpers/auth-current-user';
import { ValidationError } from '../http/errors/validation-errors';
import { ApiErrorDetailCode } from '../http/errors/error-codes';
import { UnauthorizedError, InvalidRequestError } from '../http/errors/http-errors';
import { MAX_CODE_ATTEMPTS } from '../repositories/helpers/verification-codes';
import googleIdToken from '../http/helpers/google-id-token';

const mockedVerifyIdToken = vi.mocked(googleIdToken.verifyGoogleIdToken);

/**
 * Pure unit tests for the framework-agnostic auth handlers. They call the
 * handlers directly with a normalized `HttpRequest` and a fake
 * `RouteDependencies` — no HTTP layer, no database. The cookie/email/
 * rate-limit collaborators are injected, so these tests also cover the behavior
 * that the old bypass-driven integration tests exercised.
 */

const USER_ID = '507f1f77bcf86cd799439011';

const verifiedUser = {
  id: USER_ID,
  email: 'user@example.com',
  isAdmin: false,
  hasLocalAccount: true,
  tokenVersion: 0,
  emailVerificationCode: '', // '' => verified (see isEmailVerified)
  createdAt: new Date(),
} as unknown as UserRecord;

// Non-empty emailVerificationCode => unverified (see isEmailVerified). The
// past `emailVerificationCodeLastSentAt` keeps the resend cooldown out of the way.
const unverifiedUser = {
  ...verifiedUser,
  emailVerificationCode: 'abc123',
  emailVerificationCodeLastSentAt: new Date(0),
} as unknown as UserRecord;

type UsersStub = Partial<RouteDependencies['repositories']['users']>;

const makeDeps = (overrides: {
  users?: UsersStub;
  authenticate?: RouteDependencies['authenticate'];
  emailService?: Partial<RouteDependencies['emailService']>;
  rateLimiter?: Partial<RouteDependencies['rateLimiter']>;
} = {}): RouteDependencies => {
  return {
    repositories: { users: (overrides.users ?? {}) } as RouteDependencies['repositories'],
    authenticate: overrides.authenticate ?? (async () => verifiedUser),
    emailService: (overrides.emailService ?? {}) as RouteDependencies['emailService'],
    rateLimiter: { check: async () => {}, ...overrides.rateLimiter } as RouteDependencies['rateLimiter'],
  };
};

const makeRequest = (overrides: Partial<HttpRequest> = {}): HttpRequest => ({
  method: 'POST',
  params: {},
  query: {},
  body: {},
  headers: {},
  ...overrides,
});

describe('auth handlers (unit)', () => {
  // Tests that call withEnvConfig rely on this to restore process.env + the
  // config cache; harmless for tests that never touch config.
  afterEach(restoreEnvConfig);

  describe('getUser', () => {
    it('returns null user when unauthenticated', async () => {
      const deps = makeDeps({ authenticate: (async () => null) as unknown as RouteDependencies['authenticate'] });
      const result = await getUser(makeRequest({ method: 'GET' }), deps);
      expect(result.status).toBe(200);
      expect(result.body).toEqual({ data: { user: null } });
    });

    it('returns the serialized user when authenticated', async () => {
      const deps = makeDeps();
      const result = await getUser(makeRequest({ method: 'GET' }), deps);
      expect(result.body?.data).toEqual({
        user: {
          hasLocalAccount: true,
          email: 'user@example.com',
          isAdmin: false,
          emailVerified: true,
          emailVerificationDeadline: null,
        },
      });
    });
  });

  describe('login', () => {
    it('rejects a missing email with a ValidationError', async () => {
      const deps = makeDeps();
      await expect(login(makeRequest({ body: { password: 'x' } }), deps)).rejects.toBeInstanceOf(ValidationError);
    });

    it('rejects a non-string email (NoSQL injection guard)', async () => {
      const deps = makeDeps();
      await expect(login(makeRequest({ body: { email: { $gt: '' }, password: 'x' } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
    });

    it('returns Unauthorized when the credentials are invalid', async () => {
      // verifyLogin returns null for both an unknown email and a wrong password,
      // keeping the two cases indistinguishable.
      const deps = makeDeps({ users: { verifyLogin: async () => null } });
      await expect(login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps))
        .rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('returns a token and sets the auth cookie on success', async () => {
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser } });
      const result = await login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps);
      expect(result.status).toBe(200);
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      const cookie = result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME);
      expect(cookie?.value).toEqual(expect.any(String));
      expect(cookie?.options?.httpOnly).toBe(true);
    });

    it('propagates a rate-limit rejection', async () => {
      const deps = makeDeps({
        rateLimiter: { check: async () => { throw new Error('rate limited'); } },
      });
      await expect(login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps))
        .rejects.toThrow('rate limited');
    });

    it('omits the token from the body for web callers, but still sets the cookie', async () => {
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser } });
      const result = await login(
        makeRequest({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'x-platform': 'web' } }),
        deps,
      );
      expect(result.status).toBe(200);
      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('signs in an unverified user within the grace period and reports the deadline', async () => {
      withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true', EMAIL_VERIFICATION_GRACE_DAYS: '7' });
      const createdAt = new Date();
      const deps = makeDeps({ users: { verifyLogin: async () => ({ ...unverifiedUser, createdAt }) } });

      const result = await login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps);

      expect(result.status).toBe(200);
      expect((result.body?.data as { user: unknown }).user).toMatchObject({
        emailVerified: false,
        emailVerificationDeadline: new Date(createdAt.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
    });

    it('rejects an unverified user after the grace period when REQUIRE_EMAIL_VERIFICATION is on', async () => {
      withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true', EMAIL_VERIFICATION_GRACE_DAYS: '7' });
      const createdAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      const deps = makeDeps({ users: { verifyLogin: async () => ({ ...unverifiedUser, createdAt }) } });

      const error = await login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as UnauthorizedError).details).toEqual([
        { code: 'verify_email', field: null, properties: { email: 'user@example.com' } },
      ]);
    });

    it('allows an unverified user to log in when REQUIRE_EMAIL_VERIFICATION is off', async () => {
      withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'false' });
      const deps = makeDeps({ users: { verifyLogin: async () => unverifiedUser } });

      const result = await login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps);

      expect(result.status).toBe(200);
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('records an allowed X-Platform header against the user', async () => {
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      await login(
        makeRequest({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'x-platform': 'android' } }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'android', null);
    });

    it('records a valid X-App-Version header alongside the platform', async () => {
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      await login(
        makeRequest({
          body: { email: 'a@b.com', password: 'pw' },
          headers: { 'x-platform': 'android', 'x-app-version': '1.4.2' },
        }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'android', '1.4.2');
    });

    it('records the platform with a null version when X-App-Version is malformed', async () => {
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      await login(
        makeRequest({
          body: { email: 'a@b.com', password: 'pw' },
          headers: { 'x-platform': 'web', 'x-app-version': '{"$gt":""}' },
        }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'web', null);
    });

    it('does not record an unrecognized X-Platform header value', async () => {
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      const result = await login(
        makeRequest({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'x-platform': "'; DROP TABLE users;--" } }),
        deps,
      );

      expect(result.status).toBe(200);
      expect(recordClientActivity).not.toHaveBeenCalled();
    });

    it('succeeds without recording a platform when the header is missing', async () => {
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      const result = await login(makeRequest({ body: { email: 'a@b.com', password: 'pw' } }), deps);

      expect(result.status).toBe(200);
      expect(recordClientActivity).not.toHaveBeenCalled();
    });

    it('does not fail login when recording the platform throws', async () => {
      const recordClientActivity = vi.fn(async () => { throw new Error('db down'); });
      const deps = makeDeps({ users: { verifyLogin: async () => verifiedUser, recordClientActivity } });

      const result = await login(
        makeRequest({ body: { email: 'a@b.com', password: 'pw' }, headers: { 'x-platform': 'web' } }),
        deps,
      );

      expect(result.status).toBe(200);
      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'web', null);
    });
  });

  describe('logout', () => {
    it('clears the auth cookie', async () => {
      const deps = makeDeps();
      const result = await logout(makeRequest(), deps);
      expect(result.body).toEqual({ data: true });
      const cookie = result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME);
      expect(cookie?.value).toBeNull();
    });
  });

  describe('logoutAllSessions', () => {
    it('bumps tokenVersion and re-mints the current session cookie', async () => {
      const incrementTokenVersion = vi.fn(async () => ({ ...verifiedUser, tokenVersion: 1 }) as UserRecord);
      const deps = makeDeps({ users: { incrementTokenVersion } });

      const result = await logoutAllSessions(makeRequest(), deps);

      expect(incrementTokenVersion).toHaveBeenCalledWith(USER_ID);
      expect(result.body).toEqual({ data: { success: true } });
      // The acting device stays signed in: a fresh token/cookie is issued.
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });
  });

  describe('changePassword', () => {
    it('rejects an incorrect current password without changing anything', async () => {
      const setPasswordFn = vi.fn(async () => verifiedUser);
      const deps = makeDeps({ users: { verifyPassword: async () => false, setPassword: setPasswordFn } });

      await expect(
        changePassword(makeRequest({ body: { currentPassword: 'wrong', newPassword: 'password123' } }), deps),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(setPasswordFn).not.toHaveBeenCalled();
    });

    it('changes the password and re-mints the current session cookie', async () => {
      const setPasswordFn = vi.fn(async () => ({ ...verifiedUser, tokenVersion: 1 }) as UserRecord);
      const deps = makeDeps({ users: { verifyPassword: async () => true, setPassword: setPasswordFn } });

      const result = await changePassword(
        makeRequest({ body: { currentPassword: 'password123', newPassword: 'newpassword123' } }),
        deps,
      );

      expect(setPasswordFn).toHaveBeenCalledWith(USER_ID, 'newpassword123');
      expect(result.body).toEqual({ data: { success: true } });
      // Bumping tokenVersion would log this device out too, so a fresh cookie is set.
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });
  });

  describe('setPassword', () => {
    it('sets a first password for a Google-only account and re-mints the cookie', async () => {
      const setPasswordFn = vi.fn(async () => ({ ...verifiedUser, hasLocalAccount: true, tokenVersion: 1 }) as UserRecord);
      const googleOnlyUser = { ...verifiedUser, hasLocalAccount: false } as UserRecord;
      const deps = makeDeps({
        users: { setPassword: setPasswordFn },
        authenticate: (async () => googleOnlyUser) as RouteDependencies['authenticate'],
      });

      const result = await setPassword(
        makeRequest({ body: { password: 'password123', confirmPassword: 'password123' } }),
        deps,
      );

      expect(setPasswordFn).toHaveBeenCalledWith(USER_ID, 'password123');
      expect(result.body).toEqual({ data: { success: true } });
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('rejects setting a password when the account already has one', async () => {
      const setPasswordFn = vi.fn(async () => verifiedUser);
      const deps = makeDeps({ users: { setPassword: setPasswordFn } });

      await expect(
        setPassword(makeRequest({ body: { password: 'password123', confirmPassword: 'password123' } }), deps),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(setPasswordFn).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    it.each([
      ['web', false],
      ['android', true],
      ['ios', true],
      [undefined, true],
    ])('creates the user and enqueues a verification email (platform %s, code only: %s)', async (platform, codeOnly) => {
      const created = { ...verifiedUser, emailVerificationCode: 'CODE123' } as UserRecord;
      const create = vi.fn(async () => created);
      const queueUserEmailVerification = vi.fn();
      const deps = makeDeps({
        users: { create },
        emailService: { queueUserEmailVerification },
      });

      const result = await register(
        makeRequest({ headers: platform ? { 'x-platform': platform } : {}, body: { email: 'new@example.com', password: 'password123', locale: 'en' } }),
        deps,
      );

      expect(result.body?.data).toMatchObject({
        success: true,
        token: platform === 'web' ? undefined : expect.any(String),
        user: { email: 'user@example.com', emailVerified: false },
      });
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
      expect(create).toHaveBeenCalledWith({ email: 'new@example.com', password: 'password123', locale: 'en' });
      expect(queueUserEmailVerification).toHaveBeenCalledWith('new@example.com', 'CODE123', 'en', { codeOnly });
    });

    it('records an allowed X-Platform header against the newly created user', async () => {
      const created = { ...verifiedUser, emailVerificationCode: 'CODE123' } as UserRecord;
      const create = vi.fn(async () => created);
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({
        users: { create, recordClientActivity },
        emailService: { queueUserEmailVerification: vi.fn() },
      });

      await register(
        makeRequest({
          body: { email: 'new@example.com', password: 'password123', locale: 'en' },
          headers: { 'x-platform': 'ios' },
        }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'ios', null);
    });

    it('does not record an unrecognized X-Platform header value on register', async () => {
      const created = { ...verifiedUser, emailVerificationCode: 'CODE123' } as UserRecord;
      const create = vi.fn(async () => created);
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({
        users: { create, recordClientActivity },
        emailService: { queueUserEmailVerification: vi.fn() },
      });

      const result = await register(
        makeRequest({
          body: { email: 'new@example.com', password: 'password123', locale: 'en' },
          headers: { 'x-platform': 'admin' },
        }),
        deps,
      );

      expect(result.body?.data).toMatchObject({ success: true });
      expect(recordClientActivity).not.toHaveBeenCalled();
    });

    it('succeeds without recording a platform on register when the header is missing', async () => {
      const created = { ...verifiedUser, emailVerificationCode: 'CODE123' } as UserRecord;
      const create = vi.fn(async () => created);
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({
        users: { create, recordClientActivity },
        emailService: { queueUserEmailVerification: vi.fn() },
      });

      const result = await register(
        makeRequest({ body: { email: 'new@example.com', password: 'password123', locale: 'en' } }),
        deps,
      );

      expect(result.body?.data).toMatchObject({ success: true });
      expect(recordClientActivity).not.toHaveBeenCalled();
    });

    it('returns generic success and notifies the account holder when the email is already registered', async () => {
      // `create` throws `email_in_use`; the handler returns success with no
      // session and emails the existing account holder instead (localized with
      // their stored locale).
      const create = vi.fn(async () => {
        throw new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: 'email' }]);
      });
      // No notice sent recently => the cooldown allows this one.
      const existing = {
        ...verifiedUser,
        settings: { locale: 'de' },
        existingAccountNoticeLastSentAt: new Date(0),
      } as unknown as UserRecord;
      const findByEmail = vi.fn(async () => existing);
      const recordExistingAccountNotice = vi.fn(async () => {});
      const queueUserEmailVerification = vi.fn();
      const queueExistingAccountNotice = vi.fn();
      const deps = makeDeps({
        users: { create, findByEmail, recordExistingAccountNotice },
        emailService: { queueUserEmailVerification, queueExistingAccountNotice },
      });

      const result = await register(
        makeRequest({ body: { email: 'taken@example.com', password: 'password123', locale: 'en' } }),
        deps,
      );

      expect(result.body).toEqual({ data: { success: true } });
      expect(result.cookies).toBeUndefined();
      expect(queueUserEmailVerification).not.toHaveBeenCalled();
      expect(recordExistingAccountNotice).toHaveBeenCalledWith(verifiedUser.id);
      expect(queueExistingAccountNotice).toHaveBeenCalledWith('taken@example.com', 'de');
    });

    it('suppresses the notice when one was recently sent, without changing the response', async () => {
      // A notice inside the cooldown window must not re-send — this prevents a
      // taken-email probe from flooding the victim's inbox — but the response is
      // unchanged so no enumeration signal leaks.
      const create = vi.fn(async () => {
        throw new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: 'email' }]);
      });
      const existing = {
        ...verifiedUser,
        settings: { locale: 'en' },
        existingAccountNoticeLastSentAt: new Date(),
      } as unknown as UserRecord;
      const recordExistingAccountNotice = vi.fn(async () => {});
      const queueExistingAccountNotice = vi.fn();
      const deps = makeDeps({
        users: { create, findByEmail: async () => existing, recordExistingAccountNotice },
        emailService: { queueExistingAccountNotice },
      });

      const result = await register(
        makeRequest({ body: { email: 'taken@example.com', password: 'password123', locale: 'en' } }),
        deps,
      );

      expect(result.body).toEqual({ data: { success: true } });
      expect(recordExistingAccountNotice).not.toHaveBeenCalled();
      expect(queueExistingAccountNotice).not.toHaveBeenCalled();
    });

    it('rejects an invalid body via zod', async () => {
      const deps = makeDeps({ users: { create: async () => verifiedUser } });
      await expect(register(makeRequest({ body: { email: 'bad', password: 'short' } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('resendEmailVerification', () => {
    it('returns generic success without queueing when REQUIRE_EMAIL_VERIFICATION is off', async () => {
      withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'false' });
      const queueUserEmailVerification = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => unverifiedUser },
        emailService: { queueUserEmailVerification },
      });

      const result = await resendEmailVerification(makeRequest({ body: { email: 'user@example.com' } }), deps);

      expect(result.body?.data).toMatchObject({ success: true });
      expect(queueUserEmailVerification).not.toHaveBeenCalled();
    });

    it.each([
      ['web', false],
      ['android', true],
      ['ios', true],
      [undefined, true],
    ])('queues a verification email for an unverified user when REQUIRE_EMAIL_VERIFICATION is on (platform %s, code only: %s)', async (platform, codeOnly) => {
      withEnvConfig({ REQUIRE_EMAIL_VERIFICATION: 'true' });
      const refreshed = { ...unverifiedUser, emailVerificationCode: 'NEWCODE' } as UserRecord;
      const queueUserEmailVerification = vi.fn();
      const deps = makeDeps({
        users: {
          findByEmail: async () => unverifiedUser,
          resendEmailVerification: async () => refreshed,
        },
        emailService: { queueUserEmailVerification },
      });

      const result = await resendEmailVerification(makeRequest({ headers: platform ? { 'x-platform': platform } : {}, body: { email: 'user@example.com' } }), deps);

      expect(result.body?.data).toMatchObject({ success: true });
      expect(queueUserEmailVerification).toHaveBeenCalledWith('user@example.com', 'NEWCODE', 'en', { codeOnly });
    });
  });

  describe('verifyEmail', () => {
    // Codes are looked up email-scoped now: findByEmail(email) then compare the
    // short code against the account (a short code is not globally unique).
    const pendingVerify = () => ({
      ...verifiedUser,
      emailVerificationCode: '123456',
      emailVerificationExpires: new Date(Date.now() + 60_000),
      emailVerificationAttempts: 0,
    } as unknown as UserRecord);

    it('throws a ValidationError when no account matches the email', async () => {
      const deps = makeDeps({ users: { findByEmail: async () => null } });
      await expect(verifyEmail(makeRequest({ body: { email: 'ghost@example.com', code: '123456' } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
    });

    it('records a failed attempt and rejects a wrong code', async () => {
      const recordEmailVerificationAttempt = vi.fn(async () => 1);
      const markEmailVerified = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => pendingVerify(), recordEmailVerificationAttempt, markEmailVerified },
      });
      await expect(verifyEmail(makeRequest({ body: { email: 'user@example.com', code: '000000' } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
      expect(recordEmailVerificationAttempt).toHaveBeenCalledWith(USER_ID);
      expect(markEmailVerified).not.toHaveBeenCalled();
    });

    it('rejects even the correct code once the attempt cap is reached', async () => {
      const spent = { ...pendingVerify(), emailVerificationAttempts: MAX_CODE_ATTEMPTS } as UserRecord;
      const markEmailVerified = vi.fn();
      const deps = makeDeps({
        users: {
          findByEmail: async () => spent,
          recordEmailVerificationAttempt: async () => MAX_CODE_ATTEMPTS + 1,
          markEmailVerified,
        },
      });
      await expect(verifyEmail(makeRequest({ body: { email: 'user@example.com', code: '123456' } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
      expect(markEmailVerified).not.toHaveBeenCalled();
    });

    it('returns a token and cookie on success', async () => {
      const deps = makeDeps({
        users: { findByEmail: async () => pendingVerify(), markEmailVerified: async () => verifiedUser },
      });
      const result = await verifyEmail(makeRequest({ body: { email: 'user@example.com', code: '123456' } }), deps);
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('omits the token from the body for web callers', async () => {
      const deps = makeDeps({
        users: { findByEmail: async () => pendingVerify(), markEmailVerified: async () => verifiedUser },
      });
      const result = await verifyEmail(
        makeRequest({ body: { email: 'user@example.com', code: '123456' }, headers: { 'x-platform': 'web' } }),
        deps,
      );
      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });
  });

  describe('beginPasswordReset', () => {
    it('returns generic success without queueing email for an unknown address', async () => {
      const queuePasswordResetLink = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => null },
        emailService: { queuePasswordResetLink },
      });
      const result = await beginPasswordReset(makeRequest({ body: { email: 'ghost@example.com' } }), deps);
      expect(result.body).toEqual({ data: { success: true } });
      expect(queuePasswordResetLink).not.toHaveBeenCalled();
    });

    it.each([
      ['web', false],
      ['android', true],
      ['ios', true],
      [undefined, true],
    ])('enqueues a reset link for a known address (platform %s, code only: %s)', async (platform, codeOnly) => {
      const resetUser = { ...verifiedUser, passwordResetCode: 'RESET', settings: { locale: 'en' } } as unknown as UserRecord;
      const queuePasswordResetLink = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => verifiedUser, beginPasswordReset: async () => resetUser },
        emailService: { queuePasswordResetLink },
      });
      const result = await beginPasswordReset(makeRequest({ headers: platform ? { 'x-platform': platform } : {}, body: { email: 'user@example.com' } }), deps);
      expect(result.body).toEqual({ data: { success: true } });
      expect(queuePasswordResetLink).toHaveBeenCalledWith('user@example.com', 'RESET', 'en', { codeOnly });
    });
  });

  describe('validatePasswordResetCode', () => {
    const pendingReset = () => ({
      ...verifiedUser,
      passwordResetCode: '123456',
      passwordResetExpires: new Date(Date.now() + 60_000),
      passwordResetAttempts: 0,
    } as unknown as UserRecord);

    it('returns { valid: false } and records an attempt for a wrong code', async () => {
      const recordPasswordResetAttempt = vi.fn(async () => 1);
      const deps = makeDeps({ users: { findByEmail: async () => pendingReset(), recordPasswordResetAttempt } });
      const result = await validatePasswordResetCode(
        makeRequest({ body: { email: 'user@example.com', code: '000000' } }),
        deps,
      );
      expect(result.body).toEqual({ data: { valid: false } });
      expect(recordPasswordResetAttempt).toHaveBeenCalledWith(USER_ID);
    });

    it('returns { valid: true } for a correct code without recording an attempt', async () => {
      const recordPasswordResetAttempt = vi.fn();
      const deps = makeDeps({ users: { findByEmail: async () => pendingReset(), recordPasswordResetAttempt } });
      const result = await validatePasswordResetCode(
        makeRequest({ body: { email: 'user@example.com', code: '123456' } }),
        deps,
      );
      expect(result.body).toEqual({ data: { valid: true } });
      expect(recordPasswordResetAttempt).not.toHaveBeenCalled();
    });

    it('propagates a rejection from the email-scoped rate-limit check before looking up the user', async () => {
      const findByEmail = vi.fn();
      const check = vi.fn(async (req: HttpRequest, opts: { keyFn?: (req: HttpRequest) => string }) => {
        if (opts.keyFn) {
          throw new Error('rate limited (email)');
        }
      });
      const deps = makeDeps({ users: { findByEmail }, rateLimiter: { check } });

      await expect(
        validatePasswordResetCode(
          makeRequest({ body: { email: 'user@example.com', code: '123456' } }),
          deps,
        ),
      ).rejects.toThrow('rate limited (email)');

      expect(findByEmail).not.toHaveBeenCalled();
      expect(check).toHaveBeenCalledTimes(2);
      const emailScopedCall = check.mock.calls[1]!;
      expect(emailScopedCall[1].keyFn).toBeInstanceOf(Function);
      expect(emailScopedCall[1].keyFn?.(makeRequest())).toBe('email:user@example.com');
    });
  });

  describe('completePasswordReset', () => {
    const pendingReset = () => ({
      ...verifiedUser,
      passwordResetCode: '123456',
      passwordResetExpires: new Date(Date.now() + 60_000),
      passwordResetAttempts: 0,
    } as unknown as UserRecord);

    it('rejects an unknown email/code with a ValidationError', async () => {
      const deps = makeDeps({ users: { findByEmail: async () => null } });
      await expect(
        completePasswordReset(
          makeRequest({ body: { email: 'ghost@example.com', code: '123456', newPassword: 'password123' } }),
          deps,
        ),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('records an attempt and rejects a wrong code', async () => {
      const recordPasswordResetAttempt = vi.fn(async () => 1);
      const completePasswordResetFn = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => pendingReset(), recordPasswordResetAttempt, completePasswordReset: completePasswordResetFn },
      });
      await expect(
        completePasswordReset(
          makeRequest({ body: { email: 'user@example.com', code: '000000', newPassword: 'password123' } }),
          deps,
        ),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(recordPasswordResetAttempt).toHaveBeenCalledWith(USER_ID);
      expect(completePasswordResetFn).not.toHaveBeenCalled();
    });

    it('sets a new password and returns a token + cookie', async () => {
      const completePasswordResetFn = vi.fn(async () => verifiedUser);
      const deps = makeDeps({
        users: { findByEmail: async () => pendingReset(), completePasswordReset: completePasswordResetFn },
      });
      const result = await completePasswordReset(
        makeRequest({ body: { email: 'user@example.com', code: '123456', newPassword: 'password123' } }),
        deps,
      );
      expect(completePasswordResetFn).toHaveBeenCalledWith(USER_ID, 'password123');
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('marks an unverified email verified, since the reset code reached the inbox', async () => {
      const markEmailVerified = vi.fn(async () => verifiedUser);
      const deps = makeDeps({
        users: { findByEmail: async () => pendingReset(), completePasswordReset: async () => unverifiedUser, markEmailVerified },
      });
      await completePasswordReset(
        makeRequest({ body: { email: 'user@example.com', code: '123456', newPassword: 'password123' } }),
        deps,
      );
      expect(markEmailVerified).toHaveBeenCalledWith(USER_ID);
    });

    it('omits the token from the body for web callers', async () => {
      const deps = makeDeps({
        users: { findByEmail: async () => pendingReset(), completePasswordReset: async () => verifiedUser },
      });
      const result = await completePasswordReset(
        makeRequest({
          body: { email: 'user@example.com', code: '123456', newPassword: 'password123' },
          headers: { 'x-platform': 'web' },
        }),
        deps,
      );
      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('propagates a rejection from the email-scoped rate-limit check before reading the user record', async () => {
      const findByEmail = vi.fn();
      const check = vi.fn(async (req: HttpRequest, opts: { keyFn?: (req: HttpRequest) => string }) => {
        if (opts.keyFn) {
          throw new Error('rate limited (email)');
        }
      });
      const deps = makeDeps({ users: { findByEmail }, rateLimiter: { check } });

      await expect(
        completePasswordReset(
          makeRequest({ body: { email: 'user@example.com', code: '123456', newPassword: 'password123' } }),
          deps,
        ),
      ).rejects.toThrow('rate limited (email)');

      expect(findByEmail).not.toHaveBeenCalled();
      expect(check).toHaveBeenCalledTimes(2);
      const emailScopedCall = check.mock.calls[1]!;
      expect(emailScopedCall[1].keyFn).toBeInstanceOf(Function);
      expect(emailScopedCall[1].keyFn?.(makeRequest())).toBe('email:user@example.com');
    });
  });

  describe('beginEmailChange', () => {
    // Each rejection reason gets its own code: a client that showed the
    // "same as current email" copy for a malformed address would be lying
    // about what the user did wrong.
    const beginEmailChangeError = async (body: Record<string, unknown>, users?: UsersStub) => {
      const currentUser = { ...verifiedUser, settings: { locale: 'en' } } as unknown as UserRecord;
      const deps = makeDeps({
        authenticate: (async () => currentUser) as RouteDependencies['authenticate'],
        users: { verifyPassword: async () => true, ...users },
      });
      try {
        await beginEmailChange(makeRequest({ body }), deps);
      }
      catch (err) {
        return err as ValidationError;
      }
      throw new Error('expected beginEmailChange to reject');
    };

    it('reports a missing new email as required', async () => {
      const err = await beginEmailChangeError({ newEmail: '   ', password: 'pw' });
      expect(err.details).toEqual([{ code: ApiErrorDetailCode.NewEmailRequired, field: 'newEmail' }]);
    });

    it('reports a malformed new email as invalid, not as unchanged', async () => {
      const err = await beginEmailChangeError({ newEmail: 'not-an-email', password: 'pw' });
      expect(err.details).toEqual([{ code: ApiErrorDetailCode.NewEmailInvalid, field: 'newEmail' }]);
    });

    it('reports the current address as unchanged', async () => {
      const err = await beginEmailChangeError({ newEmail: 'user@example.com', password: 'pw' });
      expect(err.details).toEqual([{ code: ApiErrorDetailCode.NewEmailUnchanged, field: 'newEmail' }]);
    });

    it('treats a differently-cased or padded current address as unchanged', async () => {
      // `beginEmailUpdate` lowercases before storing, so comparing the raw input
      // would let ' User@Example.com ' start a change to the same address.
      const err = await beginEmailChangeError({ newEmail: '  User@Example.COM  ', password: 'pw' });
      expect(err.details).toEqual([{ code: ApiErrorDetailCode.NewEmailUnchanged, field: 'newEmail' }]);
    });

    it('rejects an incorrect password', async () => {
      const deps = makeDeps({ users: { verifyPassword: async () => false } });
      await expect(
        beginEmailChange(makeRequest({ body: { newEmail: 'new@example.com', password: 'wrong' } }), deps),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it.each([
      ['web', false],
      ['android', true],
      ['ios', true],
      [undefined, true],
    ])('begins the change and enqueues the confirmation email (platform %s, code only: %s)', async (platform, codeOnly) => {
      const currentUser = { ...verifiedUser, settings: { locale: 'en' } } as unknown as UserRecord;
      const updated = { ...currentUser, newEmailVerificationCode: 'NEWCODE' } as unknown as UserRecord;
      const queueEmailUpdateLink = vi.fn();
      const deps = makeDeps({
        authenticate: (async () => currentUser) as RouteDependencies['authenticate'],
        users: { verifyPassword: async () => true, beginEmailUpdate: async () => updated },
        emailService: { queueEmailUpdateLink },
      });
      const result = await beginEmailChange(
        makeRequest({ headers: platform ? { 'x-platform': platform } : {}, body: { newEmail: 'new@example.com', password: 'pw' } }),
        deps,
      );
      expect(result.body).toEqual({ data: { success: true } });
      expect(queueEmailUpdateLink).toHaveBeenCalledWith('user@example.com', 'new@example.com', 'NEWCODE', 'en', { codeOnly });
    });
  });

  describe('getEmailChange', () => {
    it('reports an in-progress change with its expiry', async () => {
      const expires = new Date(Date.now() + 60_000);
      const currentUser = {
        ...verifiedUser,
        newEmail: 'new@example.com',
        newEmailVerificationExpires: expires,
      } as unknown as UserRecord;
      const deps = makeDeps({ authenticate: (async () => currentUser) as RouteDependencies['authenticate'] });
      const result = await getEmailChange(makeRequest({ method: 'GET' }), deps);
      expect(result.body).toEqual({ data: { newEmail: 'new@example.com', expires } });
    });

    it('reports no change in progress as nulls', async () => {
      const deps = makeDeps({ authenticate: (async () => verifiedUser) as RouteDependencies['authenticate'] });
      const result = await getEmailChange(makeRequest({ method: 'GET' }), deps);
      expect(result.body).toEqual({ data: { newEmail: null, expires: null } });
    });
  });

  describe('cancelEmailChange', () => {
    it('cancels an in-progress change and returns true', async () => {
      const currentUser = { ...verifiedUser, newEmail: 'new@example.com' } as unknown as UserRecord;
      const cancelEmailUpdate = vi.fn();
      const deps = makeDeps({
        authenticate: (async () => currentUser) as RouteDependencies['authenticate'],
        users: { cancelEmailUpdate },
      });
      const result = await cancelEmailChange(makeRequest(), deps);
      expect(result.body).toEqual({ data: true });
      expect(cancelEmailUpdate).toHaveBeenCalledWith(USER_ID);
    });

    it('returns false when no change is in progress', async () => {
      const cancelEmailUpdate = vi.fn();
      const deps = makeDeps({
        authenticate: (async () => verifiedUser) as RouteDependencies['authenticate'],
        users: { cancelEmailUpdate },
      });
      const result = await cancelEmailChange(makeRequest(), deps);
      expect(result.body).toEqual({ data: false });
      expect(cancelEmailUpdate).not.toHaveBeenCalled();
    });

    it('swallows an error from authenticate/cancelEmailUpdate and returns false', async () => {
      const deps = makeDeps({
        authenticate: (async () => { throw new Error('boom'); }) as unknown as RouteDependencies['authenticate'],
      });
      // The handler's try/catch logs unexpected errors rather than surfacing
      // them, so a caller with an already-invalid session still gets a clean
      // 200 instead of a 401/500.
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const result = await cancelEmailChange(makeRequest(), deps);
      expect(result.body).toEqual({ data: false });
      logSpy.mockRestore();
    });
  });

  describe('completeEmailChange', () => {
    // The account is found by its CURRENT email (which holds the pending code);
    // findByEmail is then called again with the new address for the uniqueness
    // check, so the stub returns the pending user only for the current email.
    const pendingChange = () => ({
      ...verifiedUser,
      newEmail: 'new@example.com',
      newEmailVerificationCode: '123456',
      newEmailVerificationExpires: new Date(Date.now() + 60_000),
      newEmailVerificationAttempts: 0,
    } as unknown as UserRecord);

    const findByEmailStub = (pending: UserRecord | null) => async (email: string) =>
      email === 'user@example.com' ? pending : null;

    it('rejects an unknown email/code with a ValidationError', async () => {
      const deps = makeDeps({ users: { findByEmail: async () => null } });
      await expect(
        completeEmailChange(makeRequest({ body: { email: 'user@example.com', code: '123456' } }), deps),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it('records a failed attempt and rejects a wrong code', async () => {
      const recordNewEmailVerificationAttempt = vi.fn(async () => 1);
      const completeEmailUpdate = vi.fn();
      const deps = makeDeps({
        users: {
          findByEmail: findByEmailStub(pendingChange()),
          recordNewEmailVerificationAttempt,
          completeEmailUpdate,
        },
      });
      await expect(
        completeEmailChange(makeRequest({ body: { email: 'user@example.com', code: '000000' } }), deps),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(recordNewEmailVerificationAttempt).toHaveBeenCalledWith(USER_ID);
      expect(completeEmailUpdate).not.toHaveBeenCalled();
    });

    it('completes the change and returns a token + cookie', async () => {
      const deps = makeDeps({
        users: {
          findByEmail: findByEmailStub(pendingChange()),
          completeEmailUpdate: async () => verifiedUser,
        },
      });
      const result = await completeEmailChange(makeRequest({ body: { email: 'user@example.com', code: '123456' } }), deps);
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('marks the new address verified when the account was unverified', async () => {
      const markEmailVerified = vi.fn(async () => verifiedUser);
      const deps = makeDeps({
        users: {
          findByEmail: findByEmailStub(pendingChange()),
          completeEmailUpdate: async () => unverifiedUser,
          markEmailVerified,
        },
      });
      await completeEmailChange(makeRequest({ body: { email: 'user@example.com', code: '123456' } }), deps);
      expect(markEmailVerified).toHaveBeenCalledWith(USER_ID);
    });

    it('omits the token from the body for web callers', async () => {
      const deps = makeDeps({
        users: {
          findByEmail: findByEmailStub(pendingChange()),
          completeEmailUpdate: async () => verifiedUser,
        },
      });
      const result = await completeEmailChange(
        makeRequest({ body: { email: 'user@example.com', code: '123456' }, headers: { 'x-platform': 'web' } }),
        deps,
      );
      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });
  });

  describe('resendEmailVerification', () => {
    it('returns generic success without queueing for an unknown email', async () => {
      const queueUserEmailVerification = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => null },
        emailService: { queueUserEmailVerification },
      });
      const result = await resendEmailVerification(
        makeRequest({ body: { email: 'ghost@example.com', locale: 'en' } }),
        deps,
      );
      expect((result.body?.data as { success: boolean }).success).toBe(true);
      expect(queueUserEmailVerification).not.toHaveBeenCalled();
    });

    it('rejects a missing email', async () => {
      const deps = makeDeps();
      await expect(resendEmailVerification(makeRequest({ body: {} }), deps)).rejects.toBeInstanceOf(ValidationError);
    });
  });

  describe('getGoogleOauthUrl', () => {
    it('echoes the url/state from the googleOauth2 helper', async () => {
      const deps = makeDeps();
      const result = await getGoogleOauthUrl(makeRequest({ method: 'GET' }), deps);

      expect(result.body?.data).toEqual({ url: 'https://example.com', state: 'state' });
    });
  });

  describe('verifyGoogleOauth', () => {
    beforeEach(() => {
      mockVerifyState.mockReset();
      mockVerifyState.mockReturnValue(false);
      mockGetUserProfileFromToken.mockReset();
      mockGetUserProfileFromToken.mockResolvedValue({ id: 'g', email: 'g@example.com', verified_email: true });
    });

    it('rejects an invalid CSRF state', async () => {
      const deps = makeDeps();
      await expect(
        verifyGoogleOauth(makeRequest({ body: { code: 'c', state: 'invalid', locale: 'en' } }), deps),
      ).rejects.toBeInstanceOf(InvalidRequestError);
    });

    it('rejects a non-string code once the state is valid (NoSQL injection guard)', async () => {
      mockVerifyState.mockReturnValue(true);
      const deps = makeDeps();
      await expect(
        verifyGoogleOauth(makeRequest({ body: { code: { $gt: '' }, state: 'ok', locale: 'en' } }), deps),
      ).rejects.toBeInstanceOf(InvalidRequestError);
    });

    it('rejects an unverified Google email with EmailNotVerified', async () => {
      mockVerifyState.mockReturnValue(true);
      mockGetUserProfileFromToken.mockResolvedValue({ id: 'g', email: 'g@example.com', verified_email: false });
      const deps = makeDeps();

      const call = verifyGoogleOauth(makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' } }), deps);
      await expect(call).rejects.toBeInstanceOf(ValidationError);
      await expect(call).rejects.toMatchObject({
        details: [{ code: ApiErrorDetailCode.EmailNotVerified }],
      });
    });

    it('links the Google account to an existing user without a googleId', async () => {
      mockVerifyState.mockReturnValue(true);
      const existing = { ...verifiedUser, email: 'g@example.com', googleId: null } as unknown as UserRecord;
      const linkGoogleAccount = vi.fn(async () => {});
      const deps = makeDeps({ users: { findByEmail: async () => existing, linkGoogleAccount } });

      await verifyGoogleOauth(makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' } }), deps);

      expect(linkGoogleAccount).toHaveBeenCalledWith(existing.id, 'g');
    });

    it('creates a new account when no existing user is found', async () => {
      mockVerifyState.mockReturnValue(true);
      const created = { ...verifiedUser, email: 'g@example.com', hasLocalAccount: false } as unknown as UserRecord;
      const create = vi.fn(async () => created);
      const deps = makeDeps({ users: { findByEmail: async () => null, create } });

      const result = await verifyGoogleOauth(
        makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' } }),
        deps,
      );

      expect(create).toHaveBeenCalledWith({
        email: 'g@example.com',
        emailVerificationCode: '',
        password: null,
        googleId: 'g',
        locale: 'en',
      });
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('omits the token from the body for web callers, but still sets the cookie', async () => {
      // The mocked googleOauth2 helper (see top of file) always resolves the
      // profile to email 'g@example.com'.
      mockVerifyState.mockReturnValue(true);
      const existing = { ...verifiedUser, email: 'g@example.com', googleId: 'already-linked' } as unknown as UserRecord;
      const deps = makeDeps({ users: { findByEmail: async () => existing } });

      const result = await verifyGoogleOauth(
        makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' }, headers: { 'x-platform': 'web' } }),
        deps,
      );

      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('records an allowed X-Platform header against an existing user logging in via Google', async () => {
      mockVerifyState.mockReturnValue(true);
      const existing = { ...verifiedUser, email: 'g@example.com', googleId: 'already-linked' } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { findByEmail: async () => existing, recordClientActivity } });

      await verifyGoogleOauth(
        makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' }, headers: { 'x-platform': 'web' } }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'web', null);
    });

    it('records an allowed X-Platform header against a newly created Google account', async () => {
      mockVerifyState.mockReturnValue(true);
      const created = { ...verifiedUser, email: 'g@example.com' } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({
        users: { findByEmail: async () => null, create: async () => created, recordClientActivity },
      });

      await verifyGoogleOauth(
        makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' }, headers: { 'x-platform': 'android' } }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'android', null);
    });

    it('does not record an unrecognized X-Platform header on Google login', async () => {
      mockVerifyState.mockReturnValue(true);
      const existing = { ...verifiedUser, email: 'g@example.com', googleId: 'already-linked' } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { findByEmail: async () => existing, recordClientActivity } });

      await verifyGoogleOauth(
        makeRequest({ body: { code: 'c', state: 'ok', locale: 'en' }, headers: { 'x-platform': 'desktop' } }),
        deps,
      );

      expect(recordClientActivity).not.toHaveBeenCalled();
    });
  });

  describe('googleIdTokenLogin', () => {
    beforeEach(() => {
      mockedVerifyIdToken.mockReset();
    });

    it('rejects a missing idToken with a ValidationError', async () => {
      const deps = makeDeps();
      await expect(googleIdTokenLogin(makeRequest({ body: {} }), deps))
        .rejects.toBeInstanceOf(ValidationError);
      expect(mockedVerifyIdToken).not.toHaveBeenCalled();
    });

    it('rejects a non-string idToken (NoSQL injection guard)', async () => {
      const deps = makeDeps();
      await expect(googleIdTokenLogin(makeRequest({ body: { idToken: { $gt: '' } } }), deps))
        .rejects.toBeInstanceOf(ValidationError);
    });

    it('maps a verification failure to an InvalidRequestError', async () => {
      mockedVerifyIdToken.mockRejectedValue(new Error('Invalid Google id_token (status 400)'));
      const deps = makeDeps();
      await expect(googleIdTokenLogin(makeRequest({ body: { idToken: 'bad' } }), deps))
        .rejects.toBeInstanceOf(InvalidRequestError);
    });

    it('links the Google account to an existing user and returns a token + cookie', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...verifiedUser, googleId: null } as unknown as UserRecord;
      const linkGoogleAccount = vi.fn(async () => {});
      const create = vi.fn();
      const deps = makeDeps({
        users: { findByEmail: async () => existing, linkGoogleAccount, create },
      });

      const result = await googleIdTokenLogin(makeRequest({ body: { idToken: 'good' } }), deps);

      expect(linkGoogleAccount).toHaveBeenCalledWith(USER_ID, 'g-sub-1');
      expect(create).not.toHaveBeenCalled();
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('claims an unverified password account instead of sharing it', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...unverifiedUser, googleId: null } as unknown as UserRecord;
      const claimed = { ...verifiedUser, googleId: 'g-sub-1', hasLocalAccount: false, tokenVersion: 1 } as unknown as UserRecord;
      const claimUnverifiedAccount = vi.fn(async () => claimed);
      const linkGoogleAccount = vi.fn();
      const deps = makeDeps({ users: { findByEmail: async () => existing, claimUnverifiedAccount, linkGoogleAccount } });

      const result = await googleIdTokenLogin(makeRequest({ body: { idToken: 'good' } }), deps);

      expect(claimUnverifiedAccount).toHaveBeenCalledWith(USER_ID, 'g-sub-1');
      expect(linkGoogleAccount).not.toHaveBeenCalled();
      expect((result.body?.data as { user: unknown }).user).toMatchObject({ hasLocalAccount: false, emailVerified: true });
    });

    it('does not re-link when the existing user already has a googleId', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...verifiedUser, googleId: 'already-linked' } as unknown as UserRecord;
      const linkGoogleAccount = vi.fn();
      const deps = makeDeps({ users: { findByEmail: async () => existing, linkGoogleAccount } });

      await googleIdTokenLogin(makeRequest({ body: { idToken: 'good' } }), deps);

      expect(linkGoogleAccount).not.toHaveBeenCalled();
    });

    it('creates a new OAuth-only account for an unknown email', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-2',
        email: 'new@example.com',
        audience: 'aud',
      });
      const created = { ...verifiedUser, email: 'new@example.com', hasLocalAccount: false } as unknown as UserRecord;
      const create = vi.fn(async () => created);
      const deps = makeDeps({ users: { findByEmail: async () => null, create } });

      const result = await googleIdTokenLogin(
        makeRequest({ body: { idToken: 'good', locale: 'en' } }),
        deps,
      );

      expect(create).toHaveBeenCalledWith({
        email: 'new@example.com',
        emailVerificationCode: '',
        password: null,
        googleId: 'g-sub-2',
        locale: 'en',
      });
      expect(typeof (result.body?.data as { token: string }).token).toBe('string');
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('omits the token from the body for web callers, but still sets the cookie', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...verifiedUser, googleId: 'already-linked' } as unknown as UserRecord;
      const deps = makeDeps({ users: { findByEmail: async () => existing } });

      const result = await googleIdTokenLogin(
        makeRequest({ body: { idToken: 'good' }, headers: { 'x-platform': 'web' } }),
        deps,
      );

      expect((result.body?.data as { token?: string })?.token).toBeUndefined();
      expect(result.cookies?.find((c) => c.name === AUTH_COOKIE_NAME)?.value).toEqual(expect.any(String));
    });

    it('records an allowed X-Platform header against an existing user logging in via id-token', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...verifiedUser, googleId: 'already-linked' } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { findByEmail: async () => existing, recordClientActivity } });

      await googleIdTokenLogin(
        makeRequest({ body: { idToken: 'good' }, headers: { 'x-platform': 'android' } }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'android', null);
    });

    it('records an allowed X-Platform header against a newly created id-token account', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-2',
        email: 'new@example.com',
        audience: 'aud',
      });
      const created = { ...verifiedUser, email: 'new@example.com', hasLocalAccount: false } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({
        users: { findByEmail: async () => null, create: async () => created, recordClientActivity },
      });

      await googleIdTokenLogin(
        makeRequest({ body: { idToken: 'good', locale: 'en' }, headers: { 'x-platform': 'ios' } }),
        deps,
      );

      expect(recordClientActivity).toHaveBeenCalledWith(USER_ID, 'ios', null);
    });

    it('does not record an unrecognized X-Platform header on id-token login', async () => {
      mockedVerifyIdToken.mockResolvedValue({
        googleUserId: 'g-sub-1',
        email: 'user@example.com',
        audience: 'aud',
      });
      const existing = { ...verifiedUser, googleId: 'already-linked' } as unknown as UserRecord;
      const recordClientActivity = vi.fn(async () => {});
      const deps = makeDeps({ users: { findByEmail: async () => existing, recordClientActivity } });

      await googleIdTokenLogin(
        makeRequest({ body: { idToken: 'good' }, headers: { 'x-platform': 'desktop' } }),
        deps,
      );

      expect(recordClientActivity).not.toHaveBeenCalled();
    });
  });
});
