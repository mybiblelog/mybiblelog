import type { Hono } from 'hono';
import { getRequestListener } from '@hono/node-server';

import { getConfig } from './config';
import { ensureIndexes } from './mongo/useCollections';
import useRepositories from './repositories/useRepositories';
import initReminderService from './services/reminder.service';
import initUnverifiedAccountCleanup from './services/unverified-account-cleanup.service';
import buildApp from './app';
import useEmailService from './services/email/email-service';

export { closeConnection } from './mongo/useCollections';

// Adapts the app's fetch handler to a Node `(req, res)` listener, for callers
// that own their own `http.Server` (scripts/start-single-process.mjs).
export const toNodeListener = (app: Hono) => getRequestListener(app.fetch);

// Runs the full API boot sequence (database connection, indexes, email,
// reminder and unverified-account cleanup services) and returns the Hono app without binding a port, so
// the app can be served either standalone (server.ts) or embedded in the
// single-process launcher alongside the Nuxt server.
export const bootApi = async (): Promise<Hono> => {
  if (getConfig().dataStore === 'memory') {
    console.log('Using in-memory data store; data is lost on restart');
  }
  else {
    // make sure the database connection is established
    await useRepositories();
    // Build the unique/text indexes the data layer relies on.
    await ensureIndexes();
  }
  const emailService = await useEmailService();
  await initReminderService({ emailService });
  initUnverifiedAccountCleanup();
  return buildApp();
};

export default bootApi;
