import { afterAll, beforeAll } from 'vitest';
import { API_TEST_DB_NAME, isLiveMode, isMemoryStore } from './integration-env';
import { deriveTestDatabaseUri } from './test-database';

/**
 * Per-file setup for the HTTP integration suites (runs after setup-env.ts).
 *
 * In-process mode (default) runs the API inside this Vitest worker, so this file
 * gives it the environment the suites expect: a dedicated database (dropped by
 * integration-global-setup.ts), email verification off so test users can log in
 * straight after registering, and mobile version thresholds.
 *
 * In live mode the API under test runs elsewhere with its own environment, and
 * the test process must share its database (admin promotion writes to it
 * directly), so nothing is overridden.
 *
 * Must not statically import `config` or `useCollections`: they would read
 * `MONGODB_URI` before the override below.
 */
if (!isLiveMode()) {
  process.env.MONGODB_URI = deriveTestDatabaseUri(process.env.MONGODB_URI!, API_TEST_DB_NAME);
  process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
  // mobile-app.test.ts needs a minimum supported version above 0.0.1.
  process.env.MOBILE_IOS_MIN_VERSION ??= '1.0.0';
  process.env.MOBILE_ANDROID_MIN_VERSION ??= '1.0.0';

  if (!isMemoryStore()) {
    beforeAll(async () => {
      const { ensureIndexes } = await import('../mongo/useCollections');
      await ensureIndexes();
    });
  }
}

if (!isMemoryStore()) {
  afterAll(async () => {
    const { closeConnection } = await import('../mongo/useCollections');
    await closeConnection();
  });
}
