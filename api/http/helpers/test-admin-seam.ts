import { getConfig } from '../../config';

/**
 * Whether the test-only "make admin" seam (`POST /test/make-admin`) exists at
 * all. It exists only when the API runs in development *and* on the in-memory
 * data store, where the live-server tests can't promote an admin by writing to
 * a shared database (see `api/test/helpers.ts`). An exact match on
 * `development` means a `production` or `test` deployment never has it, even
 * if it were misconfigured onto the memory store.
 */
export const isTestAdminSeamEnabled = (): boolean => {
  const config = getConfig();
  return config.nodeEnv === 'development' && config.dataStore === 'memory';
};

/**
 * The seam only promotes accounts on `example.com`, a domain reserved by
 * RFC 2606 that no real user can own, so it can never grant a real account
 * admin even when every other gate is open.
 */
export const TEST_ADMIN_EMAIL_DOMAIN = 'example.com';
