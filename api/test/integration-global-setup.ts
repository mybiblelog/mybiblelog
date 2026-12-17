import path from 'node:path';
import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';
import { API_TEST_DB_NAME, isLiveMode, isMemoryStore } from './integration-env';
import { deriveTestDatabaseUri } from './test-database';

const dropTestDatabase = async (uri: string): Promise<void> => {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    await client.db().dropDatabase();
  }
  finally {
    await client.close();
  }
};

/**
 * Starts and ends each in-process integration run with an empty test database.
 * Runs once in the main Vitest process, outside the per-file setup, so it loads
 * the env files itself (same precedence as setup-env.ts).
 */
export default async function setup(): Promise<(() => Promise<void>) | void> {
  if (isLiveMode() || isMemoryStore()) {
    return;
  }
  dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
  dotenv.config({ path: path.resolve(__dirname, '../../.env.example'), quiet: true });
  const uri = deriveTestDatabaseUri(process.env.MONGODB_URI!, API_TEST_DB_NAME);

  await dropTestDatabase(uri);
  return () => dropTestDatabase(uri);
}
