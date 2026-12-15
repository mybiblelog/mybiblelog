import crypto from 'node:crypto';
import buildApp from '../app';
import useRepositories from '../repositories/useRepositories';
import { createTestClient, type Transport } from './http-client';

/**
 * Picks how requests reach the API (see vitest.integration.config.ts):
 *  - in-process (default): straight into the Hono app's fetch handler.
 *  - `API_TEST_MODE=live`: real HTTP to the API running at TEST_API_URL.
 */
const createTransport = (): Transport => {
  if (process.env.API_TEST_MODE === 'live') {
    const { TEST_API_URL } = process.env;
    if (!TEST_API_URL) {
      throw new Error('TEST_API_URL environment variable is not set');
    }
    return (path, init) => fetch(new URL(path, TEST_API_URL), init);
  }
  let app: ReturnType<typeof buildApp> | undefined;
  return async (path, init) => {
    app ??= buildApp();
    return app.request(path, init);
  };
};

const api = createTestClient(createTransport());

const generateTestEmail = (): string => {
  return 'test_user_' + crypto.randomBytes(10).toString('hex') + '@example.com';
};

const generateRandomString = (bytes: number): string => {
  return crypto.randomBytes(bytes).toString('hex');
};

export interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
}

interface CreateTestUserOptions {
  locale?: string;
  isAdmin?: boolean;
}

/**
 * Grants admin to a freshly registered test user. Tries the API's test-only
 * seam first, which exists only when the API runs with NODE_ENV=development and
 * DATA_STORE=memory. When the seam is absent (404) this process can reach the
 * API's data (in-process, or a live API on the shared MongoDB), so promote
 * through the repository directly.
 */
async function promoteToAdmin(email: string): Promise<void> {
  const seamResponse = await api
    .post('/api/test/make-admin')
    .set('x-test-bypass-secret', process.env.TEST_BYPASS_SECRET!)
    .send({ email });
  if (seamResponse.status === 200) {
    return;
  }
  if (seamResponse.status !== 404) {
    throw new Error(`Admin promotion seam failed with ${seamResponse.status}: ${JSON.stringify(seamResponse.body)}`);
  }
  if (process.env.API_TEST_MODE === 'live' && process.env.DATA_STORE === 'memory') {
    // Falling back would promote the user in this process's own empty memory
    // store, which a live API never sees; fail loudly instead.
    throw new Error(
      'POST /api/test/make-admin returned 404 but DATA_STORE=memory: run the API under test '
      + 'with NODE_ENV=development and DATA_STORE=memory, and the same TEST_BYPASS_SECRET as the tests.',
    );
  }
  const { users } = await useRepositories();
  const user = await users.findByEmail(email);
  if (!user) {
    throw new Error('Failed to load test user for admin promotion');
  }
  await users.setAdmin(user.id, true);
}

/**
 * Creates a test user and returns a token
 */
async function createTestUser({ locale = 'en', isAdmin = false }: CreateTestUserOptions = {}): Promise<TestUser> {
  const email = generateTestEmail();
  const password = crypto.randomBytes(10).toString('hex');
  const testBypassSecret = process.env.TEST_BYPASS_SECRET;

  // Register the user. The bypass header only skips rate limiting; the API under
  // test must run with REQUIRE_EMAIL_VERIFICATION=false so the user can log in
  // without verifying (the in-process setup sets it; a live server must too).
  const registerResponse = await api
    .post('/api/auth/register')
    .set('x-test-bypass-secret', testBypassSecret!)
    .send({ email, password, locale });

  if (registerResponse.status !== 200) {
    throw new Error(`Failed to register test user: ${registerResponse.body.message}`);
  }

  // Admin is not grantable through the register endpoint.
  if (isAdmin) {
    await promoteToAdmin(email);
  }

  // Login to get the token
  const loginResponse = await api
    .post('/api/auth/login')
    .set('x-test-bypass-secret', testBypassSecret!)
    .send({ email, password });

  if (loginResponse.status !== 200) {
    throw new Error(`Failed to login test user: ${loginResponse.body.message}`);
  }

  return {
    id: loginResponse.body.data.id,
    email,
    password,
    token: loginResponse.body.data.token,
  };
}

/**
 * Deletes a test user
 */
async function deleteTestUser(user: TestUser | { token: TestUser['token'] }): Promise<void> {
  await api.delete(`/api/settings/account`)
    .set('Authorization', `Bearer ${user.token}`);
}

export {
  api as requestApi,
  generateTestEmail,
  generateRandomString,
  createTestUser,
  deleteTestUser,
};

// Named exports for convenience
export const createTestAdmin = () => createTestUser({ isAdmin: true });

