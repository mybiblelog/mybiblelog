import path from 'node:path';
import dotenv from 'dotenv';
import { afterAll } from 'vitest';
import { deriveTestDatabaseUri } from '../test-database';

/**
 * Repository test setup. Runs (via Vitest `setupFiles`) before any test module
 * imports `config`/`useCollections`, so it can redirect the data layer at a
 * dedicated test database. Dev data is therefore never touched and the suite is
 * free to make whole-collection assertions.
 *
 * Important: this file must NOT statically import `config` or `useCollections`
 * — those evaluate `config` (which reads `MONGODB_URI`) at import time, which
 * would happen before the override below. Teardown therefore imports the
 * connection module lazily, after the override is in place.
 */

// Load the root .env to obtain the base connection string.
dotenv.config({
  path: path.resolve(__dirname, '../../../.env'),
  quiet: true,
});

const REPO_TEST_DB_NAME = 'mybiblelog_repo_test';

const baseUri = process.env.MONGODB_URI;
if (!baseUri) {
  throw new Error('MONGODB_URI is not set; cannot derive the repository test database URI');
}

// Override before `config` is ever imported. `config` loads .env with dotenv's
// default `override: false`, so the value set here wins.
process.env.MONGODB_URI = deriveTestDatabaseUri(baseUri, REPO_TEST_DB_NAME);

// Drop the dedicated test database and release the connection after each test
// file so dev data stays clean and Vitest can exit without open handles.
afterAll(async () => {
  // Imported lazily so the MONGODB_URI override above is already in place when
  // `config` is first evaluated.
  const { dropDatabase, closeConnection } = await import('../../mongo/useCollections');
  await dropDatabase();
  await closeConnection();
});
