import { describe, it, expect, vi, afterEach } from 'vitest';
import { withEnvConfig, restoreEnvConfig } from './config-helpers';
import { makeTestAdmin } from '../http/handlers/test-make-admin';
import { type HttpRequest, type RouteDependencies } from '../http/types';
import { NotFoundError } from '../http/errors/http-errors';
import { ValidationError } from '../http/errors/validation-errors';

/**
 * Unit tests for the test-only "make admin" seam. Every gate must refuse on its
 * own: environment (development + memory store), the bypass secret, and the
 * reserved test-account domain.
 */

const SECRET = 'secret-value';
const ENABLED = { NODE_ENV: 'development', DATA_STORE: 'memory', TEST_BYPASS_SECRET: SECRET };
const USER = { id: '507f1f77bcf86cd799439011', email: 'test_user_abc@example.com', isAdmin: false };

const makeDeps = (found: typeof USER | null = USER) => {
  const findByEmail = vi.fn(async () => found);
  const setAdmin = vi.fn(async (id: string, isAdmin: boolean) => ({ ...USER, id, isAdmin }));
  const deps: RouteDependencies = {
    repositories: { users: { findByEmail, setAdmin } } as unknown as RouteDependencies['repositories'],
    authenticate: (async () => { throw new Error('not used'); }) as unknown as RouteDependencies['authenticate'],
    emailService: {} as RouteDependencies['emailService'],
    rateLimiter: { check: async () => {} } as unknown as RouteDependencies['rateLimiter'],
  };
  return { deps, findByEmail, setAdmin };
};

const makeRequest = (overrides: Partial<HttpRequest> = {}): HttpRequest => ({
  method: 'POST',
  params: {},
  query: {},
  body: { email: USER.email },
  headers: { 'x-test-bypass-secret': SECRET },
  ...overrides,
});

describe('makeTestAdmin handler', () => {
  afterEach(restoreEnvConfig);

  it.each([
    ['production', { ...ENABLED, NODE_ENV: 'production' }],
    ['test', { ...ENABLED, NODE_ENV: 'test' }],
    ['the mongo store', { ...ENABLED, DATA_STORE: 'mongo', MONGODB_URI: 'mongodb://localhost:27017' }],
    ['no configured bypass secret', { ...ENABLED, TEST_BYPASS_SECRET: undefined }],
  ])('returns 404 under %s and promotes no one', async (_label, env) => {
    withEnvConfig(env);
    const { deps, setAdmin } = makeDeps();
    await expect(makeTestAdmin(makeRequest(), deps)).rejects.toBeInstanceOf(NotFoundError);
    expect(setAdmin).not.toHaveBeenCalled();
  });

  it('returns 404 when the bypass header is missing or wrong', async () => {
    withEnvConfig(ENABLED);
    const { deps, setAdmin } = makeDeps();
    await expect(makeTestAdmin(makeRequest({ headers: {} }), deps)).rejects.toBeInstanceOf(NotFoundError);
    await expect(makeTestAdmin(makeRequest({ headers: { 'x-test-bypass-secret': 'wrong' } }), deps))
      .rejects.toBeInstanceOf(NotFoundError);
    expect(setAdmin).not.toHaveBeenCalled();
  });

  it('rejects accounts outside the reserved test domain', async () => {
    withEnvConfig(ENABLED);
    const { deps, setAdmin } = makeDeps();
    for (const email of ['someone@gmail.com', 'x@example.com.evil.org', 'x@notexample.com']) {
      await expect(makeTestAdmin(makeRequest({ body: { email } }), deps)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(setAdmin).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown account', async () => {
    withEnvConfig(ENABLED);
    const { deps, setAdmin } = makeDeps(null);
    await expect(makeTestAdmin(makeRequest(), deps)).rejects.toBeInstanceOf(NotFoundError);
    expect(setAdmin).not.toHaveBeenCalled();
  });

  it('promotes the account when every gate passes', async () => {
    withEnvConfig(ENABLED);
    const { deps, findByEmail, setAdmin } = makeDeps();
    const result = await makeTestAdmin(makeRequest({ body: { email: '  TEST_USER_ABC@Example.com ' } }), deps);

    expect(findByEmail).toHaveBeenCalledWith(USER.email); // trimmed + lower-cased
    expect(setAdmin).toHaveBeenCalledWith(USER.id, true);
    expect(result).toEqual({ status: 200, body: { data: { ...USER, isAdmin: true } } });
  });
});

describe('POST /api/test/make-admin registration', () => {
  afterEach(() => {
    restoreEnvConfig();
    vi.resetModules();
  });

  // The router decides at import time, so load a fresh app per environment.
  const loadApp = async () => {
    vi.resetModules();
    const { default: buildApp } = await import('../app');
    return buildApp();
  };

  // A non-test-domain body gets 400 from the handler's validation if the route
  // exists, and 404 from the app's fallthrough if it doesn't.
  const postBadDomain = async () => (await loadApp()).request('/api/test/make-admin', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-test-bypass-secret': SECRET },
    body: JSON.stringify({ email: 'someone@gmail.com' }),
  });

  it('is not routed outside development + memory', async () => {
    withEnvConfig({ ...ENABLED, DATA_STORE: 'mongo', MONGODB_URI: 'mongodb://localhost:27017' });
    expect((await postBadDomain()).status).toBe(404);
  });

  it('is routed in development + memory', async () => {
    withEnvConfig(ENABLED);
    expect((await postBadDomain()).status).toBe(400);
  });
});
