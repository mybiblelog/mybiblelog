import { getConfig } from '../config';
import useCollections, { closeConnection as closeMongoConnection, ensureIndexes, type Collections } from '../mongo/useCollections';
import { createDailyReminderRepository } from './daily-reminder.repository';
import { createEmailRepository } from './email.repository';
import { createFeedbackRepository } from './feedback.repository';
import { createLogEntryRepository } from './log-entry.repository';
import { createPassageNoteRepository } from './passage-note.repository';
import { createPassageNoteTagRepository } from './passage-note-tag.repository';
import { createUserRepository } from './user.repository';
import { createMemoryRepositories } from './memory';
import { getMemoryStore } from './memory/store';
import { createSqliteDailyReminderRepository } from './sqlite/daily-reminder.repository';
import { createSqliteEmailRepository } from './sqlite/email.repository';
import { createSqliteFeedbackRepository } from './sqlite/feedback.repository';
import { createSqliteLogEntryRepository } from './sqlite/log-entry.repository';
import { createSqlitePassageNoteRepository } from './sqlite/passage-note.repository';
import { createSqlitePassageNoteTagRepository } from './sqlite/passage-note-tag.repository';
import { createSqliteUserRepository } from './sqlite/user.repository';

const createMongoRepositories = (collections: Collections) => ({
  users: createUserRepository(collections),
  logEntries: createLogEntryRepository(collections),
  passageNotes: createPassageNoteRepository(collections),
  passageNoteTags: createPassageNoteTagRepository(collections),
  dailyReminders: createDailyReminderRepository(collections),
  feedback: createFeedbackRepository(collections),
  emails: createEmailRepository(collections),
});

export type Repositories = ReturnType<typeof createMongoRepositories>;

// Loaded lazily so Mongo deployments never load `node:sqlite` (which still
// prints an experimental-feature warning when imported).
const loadSqlite = () => import('../sqlite/database');

const useSqliteRepositories = async (): Promise<Repositories> => {
  const db = await (await loadSqlite()).useDatabase();
  return {
    users: createSqliteUserRepository(db),
    logEntries: createSqliteLogEntryRepository(db),
    passageNotes: createSqlitePassageNoteRepository(db),
    passageNoteTags: createSqlitePassageNoteTagRepository(db),
    dailyReminders: createSqliteDailyReminderRepository(db),
    feedback: createSqliteFeedbackRepository(db),
    emails: createSqliteEmailRepository(db),
  };
};

/**
 * Async factory returning the repository layer. This is the only seam route
 * handlers should use for data access; the storage backend (MongoDB, the
 * process-local arrays in repositories/memory, or SQLite, per `DATA_STORE`)
 * stays an implementation detail behind it. The underlying connect is idempotent.
 */
const useRepositories = async (): Promise<Repositories> => {
  switch (getConfig().dataStore) {
  case 'memory':
    return createMemoryRepositories(getMemoryStore());
  case 'sqlite':
    return useSqliteRepositories();
  default:
    return createMongoRepositories(await useCollections());
  }
};

/**
 * Connects to the configured database and prepares it (Mongo indexes, or
 * SQLite migrations, which run on connect). The memory store needs neither.
 */
export const initDatabase = async (): Promise<void> => {
  switch (getConfig().dataStore) {
  case 'memory':
    return;
  case 'sqlite':
    await (await loadSqlite()).useDatabase();
    return;
  default:
    await ensureIndexes();
  }
};

/** Closes the configured database connection (shutdown, tests, scripts). */
export const closeDatabase = async (): Promise<void> => {
  switch (getConfig().dataStore) {
  case 'memory':
    return;
  case 'sqlite':
    await (await loadSqlite()).closeDatabase();
    return;
  default:
    await closeMongoConnection();
  }
};

export default useRepositories;
