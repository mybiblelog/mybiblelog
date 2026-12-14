import type { Hono } from 'hono';
import { getRequestListener } from '@hono/node-server';

import { getConfig } from './config';
import { initDatabase } from './repositories/useRepositories';
import initReminderService from './services/reminder.service';
import buildApp from './app';
import useEmailService from './services/email/email-service';

// Named closeConnection for scripts/start-single-process.mjs.
export { closeDatabase as closeConnection } from './repositories/useRepositories';

// Adapts the app's fetch handler to a Node `(req, res)` listener, for callers
// that own their own `http.Server` (scripts/start-single-process.mjs).
export const toNodeListener = (app: Hono) => getRequestListener(app.fetch);

// Runs the full API boot sequence (database connection, indexes, email and
// reminder services) and returns the Hono app without binding a port, so
// the app can be served either standalone (server.ts) or embedded in the
// single-process launcher alongside the Nuxt server.
export const bootApi = async (): Promise<Hono> => {
  if (getConfig().dataStore === 'memory') {
    console.log('Using in-memory data store; data is lost on restart');
  }
  // Connect and build the indexes/schema the data layer relies on.
  await initDatabase();
  const emailService = await useEmailService();
  await initReminderService({ emailService });
  return buildApp();
};

export default bootApi;
