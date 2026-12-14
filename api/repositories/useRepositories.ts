import { getConfig } from '../config';
import useCollections, { type Collections } from '../mongo/useCollections';
import { createDailyReminderRepository } from './daily-reminder.repository';
import { createEmailRepository } from './email.repository';
import { createFeedbackRepository } from './feedback.repository';
import { createLogEntryRepository } from './log-entry.repository';
import { createPassageNoteRepository } from './passage-note.repository';
import { createPassageNoteTagRepository } from './passage-note-tag.repository';
import { createReadingGoalRepository } from './reading-goal.repository';
import { createReadingPlanEnrollmentRepository } from './reading-plan-enrollment.repository';
import { createUserRepository } from './user.repository';
import { createMemoryRepositories } from './memory';
import { getMemoryStore } from './memory/store';

const createMongoRepositories = (collections: Collections) => ({
  users: createUserRepository(collections),
  logEntries: createLogEntryRepository(collections),
  passageNotes: createPassageNoteRepository(collections),
  passageNoteTags: createPassageNoteTagRepository(collections),
  readingGoals: createReadingGoalRepository(collections),
  readingPlanEnrollments: createReadingPlanEnrollmentRepository(collections),
  dailyReminders: createDailyReminderRepository(collections),
  feedback: createFeedbackRepository(collections),
  emails: createEmailRepository(collections),
});

export type Repositories = ReturnType<typeof createMongoRepositories>;

/**
 * Async factory returning the repository layer. This is the only seam route
 * handlers should use for data access; the storage backend stays an
 * implementation detail behind it. `DATA_STORE=memory` swaps MongoDB for
 * process-local arrays (see repositories/memory). Mirrors the useCollections()
 * call pattern (the underlying connect is idempotent).
 */
const useRepositories = async (): Promise<Repositories> => {
  if (getConfig().dataStore === 'memory') {
    return createMemoryRepositories(getMemoryStore());
  }
  return createMongoRepositories(await useCollections());
};

export default useRepositories;
